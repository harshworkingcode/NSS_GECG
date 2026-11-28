import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  approveVolunteerApplication,
  deleteCollectionDoc,
  issueCertificateWithCounter,
  revokeCertificate,
  updateApplicationReviewStatus,
  updateVolunteerRecord,
  upsertDocument,
} from '../../firebase/services';
import type {
  AttendanceRecord,
  CertificateRecord,
  CertificateTemplate,
  MembershipStatus,
  NssEvent,
  SiteSettings,
  VolunteerApplication,
  VolunteerProfile,
} from '../../types/nss';
import { buildCsvContent, isSafeUrl } from '../../utils/validation';
import { downloadCertificatePdf, generateCertificateQrDataUrl } from '../../utils/certificatePdf';

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// VOLUNTEERS & APPLICATIONS PANEL
// ============================================================================

interface VolunteersPanelProps {
  applications: VolunteerApplication[];
  volunteers: VolunteerProfile[];
  canExportSensitive: boolean;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export const AdminVolunteersPanel: React.FC<VolunteersPanelProps> = ({
  applications,
  volunteers,
  canExportSensitive,
  onRefresh,
  onFeedback,
}) => {
  const [subTab, setSubTab] = useState<'applications' | 'directory'>('applications');
  const [statusFilter, setStatusFilter] = useState<string>('Pending');
  const [selectedApp, setSelectedApp] = useState<VolunteerApplication | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [linkedUidInput, setLinkedUidInput] = useState('');
  const [processing, setProcessing] = useState(false);

  const [volSearch, setVolSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');

  const filteredApps = useMemo(() => {
    return applications.filter((a) => (statusFilter === 'ALL' ? true : a.status === statusFilter));
  }, [applications, statusFilter]);

  const departments = useMemo(
    () => Array.from(new Set(volunteers.map((v) => v.department).filter(Boolean))),
    [volunteers]
  );
  const batches = useMemo(
    () => Array.from(new Set(volunteers.map((v) => v.batch).filter(Boolean))),
    [volunteers]
  );
  const semesters = useMemo(
    () => Array.from(new Set(volunteers.map((v) => v.semester).filter(Boolean))),
    [volunteers]
  );

  const filteredVolunteers = useMemo(() => {
    const q = volSearch.trim().toLowerCase();
    return volunteers.filter((v) => {
      const matchSearch =
        !q ||
        v.fullName.toLowerCase().includes(q) ||
        v.volunteerId.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.studentRegNo.toLowerCase().includes(q);
      const matchDept = deptFilter === 'ALL' || v.department === deptFilter;
      const matchBatch = batchFilter === 'ALL' || v.batch === batchFilter;
      const matchSem = semFilter === 'ALL' || v.semester === semFilter;
      return matchSearch && matchDept && matchBatch && matchSem;
    });
  }, [volunteers, volSearch, deptFilter, batchFilter, semFilter]);

  const openApplicationReview = (app: VolunteerApplication) => {
    setSelectedApp(app);
    setReviewNote(app.reviewNotes || '');
    setLinkedUidInput(app.applicantUid || '');
  };

  const handleApprove = async () => {
    if (!selectedApp) return;
    setProcessing(true);
    try {
      const newVolunteerId = await approveVolunteerApplication(
        selectedApp,
        reviewNote.trim(),
        linkedUidInput.trim()
      );
      await onRefresh();
      setSelectedApp(null);
      onFeedback(`Application approved. Issued Volunteer ID: ${newVolunteerId}`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Approval failed.', true);
    } finally {
      setProcessing(false);
    }
  };

  const handleUpdateReview = async (status: 'Under Review' | 'Rejected') => {
    if (!selectedApp) return;
    setProcessing(true);
    try {
      await updateApplicationReviewStatus(
        selectedApp,
        status,
        reviewNote.trim() || `Marked as ${status} by unit administration.`
      );
      await onRefresh();
      setSelectedApp(null);
      onFeedback(`Application updated to ${status}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Update failed.', true);
    } finally {
      setProcessing(false);
    }
  };

  const handleMembershipChange = async (vol: VolunteerProfile, membershipStatus: MembershipStatus) => {
    try {
      await updateVolunteerRecord(vol.id, { membershipStatus });
      await onRefresh();
      onFeedback(`Updated ${vol.fullName} status to ${membershipStatus}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to update volunteer.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex border border-slate-200 rounded-md overflow-hidden bg-white">
          <button
            type="button"
            onClick={() => setSubTab('applications')}
            className={`px-4 py-2 text-xs font-semibold ${
              subTab === 'applications' ? 'bg-[#14213D] text-white' : 'text-[#252525] hover:bg-slate-50'
            }`}
          >
            Applications ({applications.filter((a) => a.status === 'Pending' || a.status === 'Under Review').length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('directory')}
            className={`px-4 py-2 text-xs font-semibold ${
              subTab === 'directory' ? 'bg-[#14213D] text-white' : 'text-[#252525] hover:bg-slate-50'
            }`}
          >
            Approved Volunteers ({volunteers.length})
          </button>
        </div>

        {subTab === 'directory' && (
          canExportSensitive ? (
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'nss-gec-godda-volunteers.csv',
                  ['Volunteer ID', 'Full Name', 'Reg No', 'Roll No', 'Department', 'Batch', 'Semester', 'Email', 'Mobile', 'Status', 'Joined'],
                  filteredVolunteers.map((v) => [
                    v.volunteerId,
                    v.fullName,
                    v.studentRegNo,
                    v.rollNo,
                    v.department,
                    v.batch,
                    v.semester,
                    v.email,
                    v.mobile,
                    v.membershipStatus,
                    v.joinedDate,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
            >
              <Download className="w-3.5 h-3.5" /> Export Volunteers CSV
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-[#6B7280] bg-slate-100 px-3 py-2 rounded-md">
              Bulk PII Export: Admin Only
            </span>
          )
        )}
      </div>

      {subTab === 'applications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['Pending', 'Under Review', 'Approved', 'Rejected', 'ALL'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${
                  statusFilter === st
                    ? 'bg-[#D71920] text-white border-[#D71920]'
                    : 'bg-white text-[#252525] border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {selectedApp && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="font-heading text-base font-semibold text-[#14213D]">
                    Review Application: {selectedApp.fullName}
                  </h3>
                  <p className="text-xs font-mono text-[#6B7280]">{selectedApp.referenceNumber}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="text-xs text-[#6B7280] hover:text-[#14213D]"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-[#F3F5F7] p-4 rounded-lg">
                <p><strong className="text-[#14213D]">Reg No:</strong> {selectedApp.studentRegNo}</p>
                <p><strong className="text-[#14213D]">Roll No:</strong> {selectedApp.rollNo}</p>
                <p><strong className="text-[#14213D]">Department:</strong> {selectedApp.department}</p>
                <p><strong className="text-[#14213D]">Semester / Batch:</strong> {selectedApp.semester} · {selectedApp.academicBatch}</p>
                <p><strong className="text-[#14213D]">Email:</strong> {selectedApp.email}</p>
                <p><strong className="text-[#14213D]">Mobile:</strong> {selectedApp.mobile}</p>
                <p className="md:col-span-3"><strong className="text-[#14213D]">Address:</strong> {selectedApp.address}</p>
                <p className="md:col-span-3">
                  <strong className="text-[#14213D]">Interests:</strong> {(selectedApp.areasOfInterest || []).join(', ')}
                </p>
                <p className="md:col-span-3"><strong className="text-[#14213D]">Motivation:</strong> {selectedApp.motivation}</p>
                {selectedApp.previousExperience && (
                  <p className="md:col-span-3">
                    <strong className="text-[#14213D]">Prior Experience:</strong> {selectedApp.previousExperience}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    Review Note (visible in public non-PII status tracker)
                  </label>
                  <input
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="e.g. Approved for 2026-27 intake"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    Linked Firebase Auth UID (if applicant signed in before applying)
                  </label>
                  <input
                    type="text"
                    value={linkedUidInput}
                    onChange={(e) => setLinkedUidInput(e.target.value)}
                    placeholder="Optional Auth UID for Volunteer Portal access"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>
              {selectedApp.status !== 'Approved' && (
                <div className="flex flex-wrap justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleUpdateReview('Rejected')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-50 text-[#D71920] border border-red-200 rounded-md hover:bg-red-100"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleUpdateReview('Under Review')}
                    className="px-4 py-2 text-xs font-semibold border border-slate-300 text-[#14213D] rounded-md hover:bg-slate-50"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={handleApprove}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                  >
                    <UserCheck className="w-4 h-4" /> Approve & Issue Volunteer ID
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Reference No</th>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Department / Sem</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredApps.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#6B7280]">
                        No applications in this status filter.
                      </td>
                    </tr>
                  ) : (
                    filteredApps.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs text-[#14213D]">{app.referenceNumber}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#14213D]">{app.fullName}</p>
                          <p className="text-xs text-[#6B7280]">{app.email}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#6B7280]">
                          {app.department} · {app.semester}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">{app.status}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openApplicationReview(app)}
                            className="text-xs font-semibold text-[#D71920] hover:underline"
                          >
                            Review / Decide
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'directory' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2.5" />
              <input
                type="text"
                value={volSearch}
                onChange={(e) => setVolSearch(e.target.value)}
                placeholder="Search name, ID, email..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Batches</option>
              {batches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <select
              value={semFilter}
              onChange={(e) => setSemFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Semesters</option>
              {semesters.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Volunteer ID</th>
                    <th className="px-4 py-3">Name & Contact</th>
                    <th className="px-4 py-3">Department / Batch</th>
                    <th className="px-4 py-3">Portal Link</th>
                    <th className="px-4 py-3">Membership Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredVolunteers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#6B7280]">
                        No volunteers match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredVolunteers.map((v) => (
                      <tr key={v.id}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#14213D]">
                          {v.volunteerId}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#14213D]">{v.fullName}</p>
                          <p className="text-xs text-[#6B7280]">{v.email} · {v.mobile}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#6B7280]">
                          {v.department} · {v.batch} ({v.semester})
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#6B7280]">
                          {v.uid ? `UID linked (${v.uid.slice(0, 8)}...)` : 'Not UID-linked'}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={v.membershipStatus}
                            onChange={(e) => handleMembershipChange(v, e.target.value as MembershipStatus)}
                            className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-md bg-white"
                          >
                            <option value="Active">Active</option>
                            <option value="Suspended">Suspended</option>
                            <option value="Alumni">Alumni</option>
                            <option value="Inactive">Inactive</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// CERTIFICATES & TEMPLATES PANEL
// ============================================================================

interface CertificatesPanelProps {
  templates: CertificateTemplate[];
  certificates: CertificateRecord[];
  events: NssEvent[];
  attendance: AttendanceRecord[];
  volunteers: VolunteerProfile[];
  settings: SiteSettings;
  issuedByUid: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const EMPTY_TEMPLATE = {
  name: '',
  certificateType: 'Participation Certificate',
  bodyText:
    'has actively participated in {{event}} held on {{date}} under the National Service Scheme (NSS), Government Engineering College Godda, demonstrating commendable dedication to community service.',
  logoUrl: '',
  signatory1Name: '',
  signatory1Title: 'NSS Programme Officer, GEC Godda',
  signatory1Image: '',
  signatory2Name: '',
  signatory2Title: 'Principal / Patron, GEC Godda',
  signatory2Image: '',
};

export const AdminCertificatesPanel: React.FC<CertificatesPanelProps> = ({
  templates,
  certificates,
  events,
  attendance,
  volunteers,
  settings,
  issuedByUid,
  onRefresh,
  onFeedback,
}) => {
  const [subTab, setSubTab] = useState<'issue' | 'templates' | 'registry'>('issue');
  const [tplFormOpen, setTplFormOpen] = useState(false);
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplForm, setTplForm] = useState(EMPTY_TEMPLATE);
  const [savingTpl, setSavingTpl] = useState(false);

  // Issuance state
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id || '');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(templates[0]?.id || '');
  const [customCertType, setCustomCertType] = useState('Participation Certificate');
  const [customBodyText, setCustomBodyText] = useState(EMPTY_TEMPLATE.bodyText);
  const [issuingOrg, setIssuingOrg] = useState('NSS Government Engineering College Godda, Jharkhand');
  const [sig1Name, setSig1Name] = useState('');
  const [sig1Title, setSig1Title] = useState('NSS Programme Officer, GEC Godda');
  const [sig2Name, setSig2Name] = useState('');
  const [sig2Title, setSig2Title] = useState('');
  const [manualVolId, setManualVolId] = useState('');
  const [issuing, setIssuing] = useState(false);

  // Preview / Revoke modal
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [previewQr, setPreviewQr] = useState<string>('');
  const [revokeReason, setRevokeReason] = useState('');

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);
  const selectedEvent = events.find((e) => e.id === selectedEventId) || events[0];

  const presentAttendees = useMemo(() => {
    if (!selectedEvent) return [];
    return attendance.filter((a) => a.eventId === selectedEvent.id && a.status === 'Present');
  }, [selectedEvent, attendance]);

  const applyTemplateToIssuer = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (tpl) {
      setCustomCertType(tpl.certificateType);
      setCustomBodyText(tpl.bodyText);
      setSig1Name(tpl.signatory1Name);
      setSig1Title(tpl.signatory1Title);
      setSig2Name(tpl.signatory2Name || '');
      setSig2Title(tpl.signatory2Title || '');
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplForm.name.trim() || !tplForm.signatory1Name.trim() || !tplForm.signatory1Title.trim()) {
      onFeedback('Template name and primary signatory name & title are required.', true);
      return;
    }
    if (
      !isSafeUrl(tplForm.logoUrl) ||
      !isSafeUrl(tplForm.signatory1Image) ||
      !isSafeUrl(tplForm.signatory2Image)
    ) {
      onFeedback('Template image URLs must start with http://, https://, or /.', true);
      return;
    }
    setSavingTpl(true);
    try {
      await upsertDocument('certificateTemplates', editingTplId, {
        name: tplForm.name.trim(),
        certificateType: tplForm.certificateType.trim(),
        bodyText: tplForm.bodyText.trim(),
        logoUrl: tplForm.logoUrl.trim(),
        signatory1Name: tplForm.signatory1Name.trim(),
        signatory1Title: tplForm.signatory1Title.trim(),
        signatory1Image: tplForm.signatory1Image.trim(),
        signatory2Name: tplForm.signatory2Name.trim(),
        signatory2Title: tplForm.signatory2Title.trim(),
        signatory2Image: tplForm.signatory2Image.trim(),
      });
      await onRefresh();
      setTplFormOpen(false);
      onFeedback(editingTplId ? 'Template updated.' : 'Template saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save template.', true);
    } finally {
      setSavingTpl(false);
    }
  };

  const handleIssueOne = async (recipient: { uid?: string; volunteerId?: string; name: string }) => {
    if (!selectedEvent) {
      onFeedback('Select an event first.', true);
      return;
    }
    if (!sig1Name.trim() || !sig1Title.trim()) {
      onFeedback('Enter at least Signatory 1 name and title before issuing certificates.', true);
      return;
    }
    setIssuing(true);
    try {
      const certId = await issueCertificateWithCounter({
        certificateType: customCertType,
        templateId: selectedTemplate?.id || '',
        uid: recipient.uid || '',
        volunteerId: recipient.volunteerId || '',
        recipientName: recipient.name,
        eventId: selectedEvent.id,
        eventName: selectedEvent.title,
        eventDate: selectedEvent.date,
        issueDate: new Date().toISOString().slice(0, 10),
        issuingOrganisation: issuingOrg,
        bodyText: customBodyText,
        logoUrl: selectedTemplate?.logoUrl || settings.officialLogoUrl || '',
        signatory1Name: sig1Name,
        signatory1Title: sig1Title,
        signatory1Image: selectedTemplate?.signatory1Image || '',
        signatory2Name: sig2Name,
        signatory2Title: sig2Title,
        signatory2Image: selectedTemplate?.signatory2Image || '',
        issuedByUid,
      });
      await onRefresh();
      onFeedback(`Issued certificate ${certId} to ${recipient.name}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Certificate issuance failed.', true);
    } finally {
      setIssuing(false);
    }
  };

  const handleBulkIssueForEvent = async () => {
    if (!selectedEvent || presentAttendees.length === 0) return;
    if (!sig1Name.trim() || !sig1Title.trim()) {
      onFeedback('Enter Signatory 1 name and title before bulk issuance.', true);
      return;
    }
    setIssuing(true);
    let count = 0;
    try {
      for (const att of presentAttendees) {
        const alreadyIssued = certificates.some(
          (c) => c.eventId === selectedEvent.id && c.uid === att.uid && c.status === 'Valid'
        );
        if (alreadyIssued) continue;
        await issueCertificateWithCounter({
          certificateType: customCertType,
          templateId: selectedTemplate?.id || '',
          uid: att.uid,
          volunteerId: att.volunteerId || '',
          recipientName: att.volunteerName,
          eventId: selectedEvent.id,
          eventName: selectedEvent.title,
          eventDate: selectedEvent.date,
          issueDate: new Date().toISOString().slice(0, 10),
          issuingOrganisation: issuingOrg,
          bodyText: customBodyText,
          logoUrl: selectedTemplate?.logoUrl || settings.officialLogoUrl || '',
          signatory1Name: sig1Name,
          signatory1Title: sig1Title,
          signatory1Image: selectedTemplate?.signatory1Image || '',
          signatory2Name: sig2Name,
          signatory2Title: sig2Title,
          signatory2Image: selectedTemplate?.signatory2Image || '',
          issuedByUid,
        });
        count += 1;
      }
      await onRefresh();
      onFeedback(`Bulk issued ${count} certificate(s) for verified Present attendees.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Bulk issuance encountered an error.', true);
    } finally {
      setIssuing(false);
    }
  };

  const openPreview = async (cert: CertificateRecord) => {
    setPreviewCert(cert);
    setRevokeReason('');
    const qr = await generateCertificateQrDataUrl(cert.certificateId);
    setPreviewQr(qr);
  };

  const handleRevoke = async () => {
    if (!previewCert || !revokeReason.trim()) {
      onFeedback('Provide a clear reason to revoke this certificate.', true);
      return;
    }
    try {
      await revokeCertificate(previewCert.certificateId, revokeReason);
      await onRefresh();
      setPreviewCert(null);
      onFeedback(`Certificate ${previewCert.certificateId} has been revoked.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to revoke certificate.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex border border-slate-200 rounded-md overflow-hidden bg-white">
          <button
            type="button"
            onClick={() => setSubTab('issue')}
            className={`px-4 py-2 text-xs font-semibold ${
              subTab === 'issue' ? 'bg-[#14213D] text-white' : 'text-[#252525] hover:bg-slate-50'
            }`}
          >
            Issue Certificates
          </button>
          <button
            type="button"
            onClick={() => setSubTab('registry')}
            className={`px-4 py-2 text-xs font-semibold ${
              subTab === 'registry' ? 'bg-[#14213D] text-white' : 'text-[#252525] hover:bg-slate-50'
            }`}
          >
            Issued Registry ({certificates.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('templates')}
            className={`px-4 py-2 text-xs font-semibold ${
              subTab === 'templates' ? 'bg-[#14213D] text-white' : 'text-[#252525] hover:bg-slate-50'
            }`}
          >
            Templates ({templates.length})
          </button>
        </div>
      </div>

      {subTab === 'issue' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              Certificate Configuration & Signatories
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Load Saved Template</label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => applyTemplateToIssuer(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="">Custom Configuration</option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>{tpl.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Associated Event *</label>
                <select
                  value={selectedEvent?.id || ''}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {events.length === 0 && <option value="">No events available</option>}
                  {events.map((evt) => (
                    <option key={evt.id} value={evt.id}>{evt.title} ({evt.date})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Certificate Type</label>
                <input
                  type="text"
                  value={customCertType}
                  onChange={(e) => setCustomCertType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 1 Name *</label>
                <input
                  type="text"
                  value={sig1Name}
                  onChange={(e) => setSig1Name(e.target.value)}
                  placeholder="Enter verified officer name"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 1 Title *</label>
                <input
                  type="text"
                  value={sig1Title}
                  onChange={(e) => setSig1Title(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Issuing Organisation</label>
                <input
                  type="text"
                  value={issuingOrg}
                  onChange={(e) => setIssuingOrg(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 2 Name (Optional)</label>
                <input
                  type="text"
                  value={sig2Name}
                  onChange={(e) => setSig2Name(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 2 Title (Optional)</label>
                <input
                  type="text"
                  value={sig2Title}
                  onChange={(e) => setSig2Title(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-[#14213D] mb-1">
                  Certificate Body Text (supports {'{{name}}'}, {'{{event}}'}, {'{{date}}'})
                </label>
                <textarea
                  rows={2}
                  value={customBodyText}
                  onChange={(e) => setCustomBodyText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-heading text-base font-semibold text-[#14213D]">
                  Verified Present Participants ({presentAttendees.length})
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Certificates are issued strictly after verified attendance is marked Present.
                </p>
              </div>
              <button
                type="button"
                disabled={issuing || presentAttendees.length === 0}
                onClick={handleBulkIssueForEvent}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
              >
                <Award className="w-4 h-4" /> Bulk Issue Unissued Certificates
              </button>
            </div>

            {presentAttendees.length === 0 ? (
              <p className="text-sm text-[#6B7280]">
                No participants marked Present for this event yet. Mark attendance in the Attendance tab first.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F3F5F7] text-[#14213D]">
                    <tr>
                      <th className="px-3 py-2">Volunteer ID</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Hours</th>
                      <th className="px-3 py-2">Certificate Status</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {presentAttendees.map((att) => {
                      const existing = certificates.find(
                        (c) => c.eventId === selectedEvent?.id && c.uid === att.uid && c.status === 'Valid'
                      );
                      return (
                        <tr key={att.id}>
                          <td className="px-3 py-2 font-mono">{att.volunteerId || '-'}</td>
                          <td className="px-3 py-2 font-medium text-[#14213D]">{att.volunteerName}</td>
                          <td className="px-3 py-2 tabular-nums">{att.hoursCredited} hrs</td>
                          <td className="px-3 py-2">
                            {existing ? (
                              <span className="text-emerald-700 font-semibold font-mono">{existing.certificateId}</span>
                            ) : (
                              <span className="text-[#6B7280]">Not Issued</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {existing ? (
                              <button
                                type="button"
                                onClick={() => openPreview(existing)}
                                className="text-xs font-semibold text-[#14213D] underline"
                              >
                                Preview / PDF
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={issuing}
                                onClick={() =>
                                  handleIssueOne({
                                    uid: att.uid,
                                    volunteerId: att.volunteerId,
                                    name: att.volunteerName,
                                  })
                                }
                                className="px-3 py-1 bg-[#14213D] text-white rounded text-xs font-semibold"
                              >
                                Issue Certificate
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-semibold text-[#14213D] mb-1">
                  Issue Individual Appreciation / Merit Certificate to Approved Volunteer
                </label>
                <select
                  value={manualVolId}
                  onChange={(e) => setManualVolId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="">Select volunteer...</option>
                  {volunteers.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.fullName} ({v.volunteerId})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={!manualVolId || issuing}
                onClick={() => {
                  const v = volunteers.find((vol) => vol.id === manualVolId);
                  if (v) {
                    handleIssueOne({ uid: v.uid, volunteerId: v.volunteerId, name: v.fullName });
                  }
                }}
                className="px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md disabled:opacity-50"
              >
                Issue Individual Certificate
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'registry' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Certificate ID</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Type & Event</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {certificates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#6B7280]">
                      No certificates issued yet.
                    </td>
                  </tr>
                ) : (
                  certificates.map((cert) => (
                    <tr key={cert.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#14213D]">
                        {cert.certificateId}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#14213D]">{cert.recipientName}</p>
                        {cert.volunteerId && <p className="text-xs text-[#6B7280] font-mono">{cert.volunteerId}</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">
                        {cert.certificateType} · {cert.eventName}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-[#6B7280]">{cert.issueDate}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            cert.status === 'Valid' ? 'text-emerald-700' : 'text-[#D71920]'
                          }`}
                        >
                          {cert.status === 'Valid' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          )}
                          {cert.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openPreview(cert)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" /> Preview / Revoke
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadCertificatePdf(cert)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'templates' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingTplId(null);
                setTplForm(EMPTY_TEMPLATE);
                setTplFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md"
            >
              <Plus className="w-4 h-4" /> New Template
            </button>
          </div>

          {tplFormOpen && (
            <form onSubmit={handleSaveTemplate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                {editingTplId ? 'Edit Certificate Template' : 'Create Certificate Template'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Template Name *</label>
                  <input
                    type="text"
                    value={tplForm.name}
                    onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Certificate Type</label>
                  <input
                    type="text"
                    value={tplForm.certificateType}
                    onChange={(e) => setTplForm({ ...tplForm, certificateType: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Logo URL (Optional)</label>
                  <input
                    type="text"
                    value={tplForm.logoUrl}
                    onChange={(e) => setTplForm({ ...tplForm, logoUrl: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 1 Name *</label>
                  <input
                    type="text"
                    value={tplForm.signatory1Name}
                    onChange={(e) => setTplForm({ ...tplForm, signatory1Name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 1 Title *</label>
                  <input
                    type="text"
                    value={tplForm.signatory1Title}
                    onChange={(e) => setTplForm({ ...tplForm, signatory1Title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 1 Signature Image URL</label>
                  <input
                    type="text"
                    value={tplForm.signatory1Image}
                    onChange={(e) => setTplForm({ ...tplForm, signatory1Image: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 2 Name (Optional)</label>
                  <input
                    type="text"
                    value={tplForm.signatory2Name}
                    onChange={(e) => setTplForm({ ...tplForm, signatory2Name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 2 Title</label>
                  <input
                    type="text"
                    value={tplForm.signatory2Title}
                    onChange={(e) => setTplForm({ ...tplForm, signatory2Title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Signatory 2 Signature Image URL</label>
                  <input
                    type="text"
                    value={tplForm.signatory2Image}
                    onChange={(e) => setTplForm({ ...tplForm, signatory2Image: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Body Text</label>
                  <textarea
                    rows={3}
                    value={tplForm.bodyText}
                    onChange={(e) => setTplForm({ ...tplForm, bodyText: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setTplFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTpl}
                  className="px-5 py-2 text-xs font-semibold bg-[#14213D] text-white rounded-md"
                >
                  {savingTpl ? 'Saving...' : 'Save Template'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl) => (
              <div key={tpl.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <h4 className="font-heading text-base font-semibold text-[#14213D]">{tpl.name}</h4>
                  <p className="text-xs font-semibold text-[#D71920] mt-0.5">{tpl.certificateType}</p>
                  <p className="text-xs text-[#6B7280] mt-2 line-clamp-3">{tpl.bodyText}</p>
                  <p className="text-xs text-[#14213D] mt-3">
                    Signatory 1: {tpl.signatory1Name} ({tpl.signatory1Title})
                  </p>
                </div>
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTplId(tpl.id);
                      setTplForm({
                        name: tpl.name,
                        certificateType: tpl.certificateType,
                        bodyText: tpl.bodyText,
                        logoUrl: tpl.logoUrl || '',
                        signatory1Name: tpl.signatory1Name,
                        signatory1Title: tpl.signatory1Title,
                        signatory1Image: tpl.signatory1Image || '',
                        signatory2Name: tpl.signatory2Name || '',
                        signatory2Title: tpl.signatory2Title || '',
                        signatory2Image: tpl.signatory2Image || '',
                      });
                      setTplFormOpen(true);
                    }}
                    className="text-xs font-semibold text-[#14213D] hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCollectionDoc('certificateTemplates', tpl.id);
                      await onRefresh();
                      onFeedback('Template deleted.');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Certificate Preview & Revoke Modal */}
      {previewCert && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Certificate Preview: {previewCert.certificateId}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                className="text-xs font-semibold text-[#6B7280] hover:text-[#14213D]"
              >
                Close
              </button>
            </div>
            <div className="border-4 border-[#14213D] p-6 rounded-lg bg-[#FDFDFD] text-center space-y-3">
              <p className="text-xs font-bold tracking-widest uppercase text-[#14213D]">
                {previewCert.issuingOrganisation}
              </p>
              <h4 className="font-heading text-xl font-bold text-[#D71920] uppercase">
                {previewCert.certificateType}
              </h4>
              <p className="text-xs text-[#6B7280]">This is to certify that</p>
              <p className="font-heading text-2xl font-bold text-[#14213D]">{previewCert.recipientName}</p>
              <p className="text-sm text-[#252525] max-w-lg mx-auto leading-relaxed">
                {previewCert.bodyText
                  .replace(/\{\{name\}\}/gi, previewCert.recipientName)
                  .replace(/\{\{event\}\}/gi, previewCert.eventName)
                  .replace(/\{\{date\}\}/gi, previewCert.eventDate)}
              </p>
              <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-left">
                <div>
                  <p className="text-xs font-semibold text-[#14213D]">{previewCert.signatory1Name}</p>
                  <p className="text-[11px] text-[#6B7280]">{previewCert.signatory1Title}</p>
                </div>
                {previewQr && (
                  <img src={previewQr} alt="Verification QR" className="w-16 h-16 border border-slate-200" />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => downloadCertificatePdf(previewCert)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
              >
                <Download className="w-4 h-4" /> Download PDF
              </button>

              {previewCert.status === 'Valid' && (
                <div className="flex items-center gap-2 flex-1 justify-end">
                  <input
                    type="text"
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    placeholder="Reason for revocation..."
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md w-56"
                  />
                  <button
                    type="button"
                    onClick={handleRevoke}
                    className="px-3.5 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md"
                  >
                    Revoke Certificate
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
