import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  createVolunteerWithCounter,
  deleteCollectionDoc,
  issueCertificateWithCounter,
  revokeCertificate,
  syncAllPublicVolunteerHours,
  updateVolunteerAdjustmentHours,
  updateVolunteerRecord,
  upsertDocument,
} from '../../firebase/services';
import type {
  AttendanceRecord,
  CertificateRecord,
  CertificateTemplate,
  MembershipStatus,
  NssEvent,
  ServiceHoursRulesConfig,
  SiteSettings,
  UserRole,
  VolunteerProfile,
} from '../../types/nss';
import {
  APPROVED_GEC_GODDA_DEPARTMENTS,
  buildCsvContent,
  EMAIL_PATTERN,
  isSafeUrl,
  MOBILE_PATTERN,
} from '../../utils/validation';
import {
  computeVolunteerHoursDashboard,
  DEFAULT_SERVICE_HOURS_RULES,
} from '../../utils/hours';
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
// VOLUNTEERS PANEL
// ============================================================================

interface VolunteersPanelProps {
  volunteers: VolunteerProfile[];
  attendance: AttendanceRecord[];
  serviceHoursRules?: ServiceHoursRulesConfig;
  actorUid?: string;
  actorEmail?: string;
  actorRole?: UserRole;
  canExportSensitive: boolean;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export const AdminVolunteersPanel: React.FC<VolunteersPanelProps> = ({
  volunteers,
  attendance,
  serviceHoursRules = DEFAULT_SERVICE_HOURS_RULES,
  actorUid = '',
  actorEmail = '',
  actorRole = 'programme_officer',
  canExportSensitive,
  onRefresh,
  onFeedback,
}) => {
  const [volSearch, setVolSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');

  const [managingVol, setManagingVol] = useState<VolunteerProfile | null>(null);
  const [adjustmentInput, setAdjustmentInput] = useState('0');
  const [adjustmentReasonInput, setAdjustmentReasonInput] = useState('');
  const [savingHoursConfig, setSavingHoursConfig] = useState(false);

  const [addFormOpen, setAddFormOpen] = useState(false);
  const [addingVol, setAddingVol] = useState(false);
  const [syncingLedgers, setSyncingLedgers] = useState(false);
  const [newVol, setNewVol] = useState({
    fullName: '',
    studentRegNo: '',
    rollNo: '',
    department: APPROVED_GEC_GODDA_DEPARTMENTS[0] as string,
    batch: `${new Date().getFullYear()}-${String((new Date().getFullYear() + 4) % 100).padStart(2, '0')}`,
    semester: '3rd',
    email: '',
    mobile: '',
    address: '',
    initialAdjustmentHours: '0',
  });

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

  const handleMembershipChange = async (vol: VolunteerProfile, membershipStatus: MembershipStatus) => {
    try {
      await updateVolunteerRecord(
        vol.id,
        { membershipStatus },
        { volunteer: vol, attendance, rules: serviceHoursRules }
      );
      await onRefresh();
      onFeedback(`Updated ${vol.fullName} status to ${membershipStatus}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to update volunteer.', true);
    }
  };

  const handleAddVolunteer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newVol.fullName.trim().length < 2) {
      onFeedback('Full name must be at least 2 characters.', true);
      return;
    }
    if (newVol.studentRegNo.trim().length < 2 || newVol.rollNo.trim().length < 1) {
      onFeedback('Registration No and Roll No are required.', true);
      return;
    }
    if (!EMAIL_PATTERN.test(newVol.email.trim())) {
      onFeedback('Enter a valid volunteer email address.', true);
      return;
    }
    const mobileDigits = newVol.mobile.replace(/\D/g, '');
    if (!MOBILE_PATTERN.test(newVol.mobile.trim()) || mobileDigits.length < 10) {
      onFeedback('Enter a valid 10-digit mobile number.', true);
      return;
    }
    const initAdj = Number(newVol.initialAdjustmentHours || 0);
    if (!Number.isFinite(initAdj) || initAdj < 0 || initAdj > 1000) {
      onFeedback('Initial adjustment hours must be between 0 and 1000.', true);
      return;
    }

    setAddingVol(true);
    try {
      const created = await createVolunteerWithCounter({
        fullName: newVol.fullName,
        studentRegNo: newVol.studentRegNo,
        rollNo: newVol.rollNo,
        department: newVol.department,
        batch: newVol.batch,
        semester: newVol.semester,
        email: newVol.email,
        mobile: newVol.mobile,
        address: newVol.address,
        initialAdjustmentHours: initAdj,
      });
      await onRefresh();
      setAddFormOpen(false);
      setNewVol((prev) => ({
        ...prev,
        fullName: '',
        studentRegNo: '',
        rollNo: '',
        email: '',
        mobile: '',
        address: '',
        initialAdjustmentHours: '0',
      }));
      onFeedback(`Added ${created.fullName} with Unique Volunteer ID ${created.volunteerId}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to create volunteer record.', true);
    } finally {
      setAddingVol(false);
    }
  };

  const handleSyncPublicHours = async () => {
    setSyncingLedgers(true);
    try {
      const count = await syncAllPublicVolunteerHours(volunteers, attendance, serviceHoursRules);
      onFeedback(`Synced ${count} volunteer public My Hours ledger(s).`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to sync public hours ledgers.', true);
    } finally {
      setSyncingLedgers(false);
    }
  };

  const openHoursManager = (vol: VolunteerProfile) => {
    setManagingVol(vol);
    setAdjustmentInput(String(vol.adjustmentHours || 0));
    setAdjustmentReasonInput('');
  };

  const handleSaveHoursAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingVol) return;
    const parsedAdj = Number(adjustmentInput);
    if (!Number.isFinite(parsedAdj) || parsedAdj < 0 || parsedAdj > 1000) {
      onFeedback('Adjustment hours must be between 0 and 1000.', true);
      return;
    }
    if (adjustmentReasonInput.trim().length < 5) {
      onFeedback('Please enter an audit reason (minimum 5 characters).', true);
      return;
    }
    setSavingHoursConfig(true);
    try {
      await updateVolunteerAdjustmentHours({
        volunteer: managingVol,
        attendance,
        newAdjustmentHours: parsedAdj,
        reason: adjustmentReasonInput.trim(),
        rules: serviceHoursRules,
        actorUid,
        actorEmail,
        actorRole,
      });
      await onRefresh();
      setManagingVol((prev) => (prev ? { ...prev, adjustmentHours: parsedAdj } : null));
      setAdjustmentReasonInput('');
      onFeedback(`Updated and audited adjustment hours for ${managingVol.fullName}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update adjustment hours.', true);
    } finally {
      setSavingHoursConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-base font-semibold text-[#14213D]">
            Verified Volunteers ({volunteers.length})
          </h2>
          <p className="text-xs text-[#6B7280]">
            Manage active unit volunteers, membership status, and audited service hour adjustments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddFormOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218]"
          >
            <UserPlus className="w-3.5 h-3.5" /> {addFormOpen ? 'Close Form' : 'Add Volunteer'}
          </button>

          <button
            type="button"
            disabled={syncingLedgers || volunteers.length === 0}
            onClick={() => void handleSyncPublicHours()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-[#14213D] text-xs font-semibold rounded-md hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingLedgers ? 'animate-spin' : ''}`} />
            <span>{syncingLedgers ? 'Syncing...' : 'Sync Public Hours'}</span>
          </button>

          {canExportSensitive ? (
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
          )}
        </div>
      </div>

      {addFormOpen && (
        <form onSubmit={handleAddVolunteer} className="bg-white border-2 border-[#14213D] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-heading text-base font-bold text-[#14213D]">
                Add Verified NSS Volunteer (Auto-generates Unique ID)
              </h3>
              <p className="text-xs text-[#6B7280]">
                Issues an official NSS-GECG-YYYY-XXXX Unique ID and enables instant My Hours lookup.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddFormOpen(false)}
              className="text-xs font-semibold text-[#6B7280] hover:text-[#14213D]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={newVol.fullName}
                onChange={(e) => setNewVol({ ...newVol, fullName: e.target.value })}
                placeholder="e.g. Aarav Kumar"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Registration No *</label>
              <input
                type="text"
                required
                value={newVol.studentRegNo}
                onChange={(e) => setNewVol({ ...newVol, studentRegNo: e.target.value })}
                placeholder="e.g. 2410411001"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">College Roll No *</label>
              <input
                type="text"
                required
                value={newVol.rollNo}
                onChange={(e) => setNewVol({ ...newVol, rollNo: e.target.value })}
                placeholder="e.g. 24ME01"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Department *</label>
              <select
                value={newVol.department}
                onChange={(e) => setNewVol({ ...newVol, department: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                {APPROVED_GEC_GODDA_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Batch *</label>
              <input
                type="text"
                required
                value={newVol.batch}
                onChange={(e) => setNewVol({ ...newVol, batch: e.target.value })}
                placeholder="e.g. 2024-28"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Semester *</label>
              <input
                type="text"
                required
                value={newVol.semester}
                onChange={(e) => setNewVol({ ...newVol, semester: e.target.value })}
                placeholder="e.g. 4th"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Email *</label>
              <input
                type="email"
                required
                value={newVol.email}
                onChange={(e) => setNewVol({ ...newVol, email: e.target.value })}
                placeholder="student@example.edu.in"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Mobile *</label>
              <input
                type="tel"
                required
                value={newVol.mobile}
                onChange={(e) => setNewVol({ ...newVol, mobile: e.target.value })}
                placeholder="10-digit mobile number"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Initial Adjustment Hours</label>
              <input
                type="number"
                min={0}
                max={1000}
                step={0.5}
                value={newVol.initialAdjustmentHours}
                onChange={(e) => setNewVol({ ...newVol, initialAdjustmentHours: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md tabular-nums"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Address / Hostel (Optional)</label>
              <input
                type="text"
                value={newVol.address}
                onChange={(e) => setNewVol({ ...newVol, address: e.target.value })}
                placeholder="Hostel / locality"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddFormOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addingVol}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{addingVol ? 'Creating...' : 'Create & Issue Unique ID'}</span>
            </button>
          </div>
        </form>
      )}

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

          {managingVol && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D71920]">
                    Volunteer Service Hours Summary & Adjustment
                  </p>
                  <h3 className="font-heading text-base font-bold text-[#14213D]">
                    {managingVol.fullName}{' '}
                    <span className="font-mono text-xs text-[#6B7280]">({managingVol.volunteerId})</span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setManagingVol(null)}
                  className="text-xs font-semibold text-[#6B7280] hover:text-[#14213D]"
                >
                  Close
                </button>
              </div>

              {(() => {
                const summary = computeVolunteerHoursDashboard({
                  volunteer: managingVol,
                  attendance,
                  rules: serviceHoursRules,
                  adjustmentHours: Number.isFinite(Number(adjustmentInput))
                    ? Number(adjustmentInput)
                    : Number(managingVol.adjustmentHours || 0),
                });
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                      <span className="text-[#6B7280]">Approved Event Hours</span>
                      <p className="mt-1 font-heading text-lg font-bold text-[#14213D] tabular-nums">
                        {summary.attendanceHours} hrs
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                      <span className="text-[#6B7280]">Approved Events</span>
                      <p className="mt-1 font-heading text-lg font-bold text-[#14213D] tabular-nums">
                        {summary.eventsAttended}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#14213D] text-white">
                      <span className="text-slate-200">Total Approved Hours</span>
                      <p className="mt-1 font-heading text-lg font-bold tabular-nums">
                        {summary.totalHours} hrs
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <span className="text-amber-900 font-semibold">Pending Approval</span>
                      <p className="mt-1 font-heading text-lg font-bold text-amber-950 tabular-nums">
                        {summary.pendingHours} hrs ({summary.pendingCount})
                      </p>
                    </div>
                  </div>
                );
              })()}

              <form onSubmit={handleSaveHoursAdjustment} className="space-y-3 bg-[#F8FAFC] p-4 rounded-lg border border-slate-200">
                <label
                  htmlFor="admin-adj-hours"
                  className="block text-xs font-semibold text-[#14213D]"
                >
                  Prior / Special Camp Adjustment Hours
                </label>
                <p className="text-[11px] text-[#6B7280]">
                  Add or adjust verified special camp or pre-portal credits with a mandatory audit reason. Approved hours and adjustments sync directly to the public Unique ID lookup ledger on My Hours.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                  <input
                    id="admin-adj-hours"
                    type="number"
                    min={0}
                    max={1000}
                    step={0.5}
                    value={adjustmentInput}
                    onChange={(e) => setAdjustmentInput(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white tabular-nums"
                  />
                  <input
                    type="text"
                    required
                    value={adjustmentReasonInput}
                    onChange={(e) => setAdjustmentReasonInput(e.target.value)}
                    placeholder="Mandatory audit reason (min 5 chars)..."
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white md:col-span-2"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingHoursConfig}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] disabled:opacity-50"
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save & Audit Adjustment</span>
                </button>
              </form>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Volunteer ID</th>
                    <th className="px-4 py-3">Name & Contact</th>
                    <th className="px-4 py-3">Department / Batch</th>
                    <th className="px-4 py-3">Service Hours</th>
                    <th className="px-4 py-3">Portal Link</th>
                    <th className="px-4 py-3">Membership Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredVolunteers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#6B7280]">
                        No volunteers match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredVolunteers.map((v) => {
                      const summary = computeVolunteerHoursDashboard({
                        volunteer: v,
                        attendance,
                        rules: serviceHoursRules,
                      });
                      return (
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
                          <td className="px-4 py-3 text-xs">
                            <div className="flex flex-col items-start gap-1">
                              <span className="font-semibold text-[#14213D] tabular-nums">
                                {summary.totalHours} hrs
                                {summary.pendingCount > 0 && (
                                  <span className="ml-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                    +{summary.pendingHours}h pending
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => openHoursManager(v)}
                                className="text-[11px] font-semibold text-[#D71920] hover:underline"
                              >
                                Adjust Hours
                              </button>
                            </div>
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
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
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
