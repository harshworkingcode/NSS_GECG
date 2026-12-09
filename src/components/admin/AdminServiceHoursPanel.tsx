import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  Hourglass,
  Lock,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  bulkApproveAttendanceRecords,
  saveServiceHoursRules,
  updateVolunteerAdjustmentHours,
  verifyAttendanceHoursRecord,
} from '../../firebase/services';
import type {
  AttendanceRecord,
  HourAuditLog,
  HourVerificationStatus,
  NssEvent,
  ServiceHourMilestone,
  ServiceHoursRulesConfig,
  UserRole,
  VolunteerProfile,
} from '../../types/nss';
import {
  ABSOLUTE_MAX_EVENT_HOURS,
  buildApprovedHoursCsv,
  buildApprovedHoursExcelXml,
  canModifyServiceHoursRules,
  computeVolunteerHoursDashboard,
  isRecordEligibleForHours,
  normalizeServiceHoursRules,
  resolveAttendanceVerificationStatus,
} from '../../utils/hours';

interface AdminServiceHoursPanelProps {
  volunteers: VolunteerProfile[];
  events: NssEvent[];
  attendance: AttendanceRecord[];
  hourAuditLogs: HourAuditLog[];
  serviceHoursRules: ServiceHoursRulesConfig;
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

type SubTabKey = 'approvals' | 'adjustments' | 'audit' | 'rules';

function triggerDownload(filename: string, mimeType: string, content: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatAuditTime(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString();
  }
  if (typeof ts === 'object') {
    const obj = ts as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') return obj.toDate().toLocaleString();
    if (typeof obj.seconds === 'number') return new Date(obj.seconds * 1000).toLocaleString();
  }
  return '—';
}

export const AdminServiceHoursPanel: React.FC<AdminServiceHoursPanelProps> = ({
  volunteers,
  events,
  attendance,
  hourAuditLogs,
  serviceHoursRules,
  actorUid,
  actorEmail,
  actorRole,
  onRefresh,
  onFeedback,
}) => {
  const [subTab, setSubTab] = useState<SubTabKey>('approvals');
  const isSuperAdmin = canModifyServiceHoursRules(actorRole) || actorRole === 'admin';

  // Approvals & Ledger state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | HourVerificationStatus>('ALL');
  const [eventFilter, setEventFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [busyRecordId, setBusyRecordId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Action modal / drawer state (Approve / Reject / Correct without window.prompt)
  const [activeDecision, setActiveDecision] = useState<{
    record: AttendanceRecord;
    mode: 'Approve' | 'Reject' | 'Correct';
  } | null>(null);
  const [decisionHours, setDecisionHours] = useState('0');
  const [decisionStatus, setDecisionStatus] = useState<'Present' | 'Absent' | 'Excused'>('Present');
  const [decisionReason, setDecisionReason] = useState('');

  // Volunteer Adjustment Hours state
  const [volSearch, setVolSearch] = useState('');
  const [editingVol, setEditingVol] = useState<VolunteerProfile | null>(null);
  const [adjHoursInput, setAdjHoursInput] = useState('0');
  const [adjReasonInput, setAdjReasonInput] = useState('');
  const [savingAdj, setSavingAdj] = useState(false);

  // Audit Log search
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('ALL');

  // Rules & Settings form state
  const [rulesDraft, setRulesDraft] = useState<ServiceHoursRulesConfig>(serviceHoursRules);
  const [targetHoursRaw, setTargetHoursRaw] = useState(
    serviceHoursRules.officialTargetHours ? String(serviceHoursRules.officialTargetHours) : ''
  );
  const [newMilestoneLabel, setNewMilestoneLabel] = useState('');
  const [newMilestoneLabelHi, setNewMilestoneLabelHi] = useState('');
  const [newMilestoneHours, setNewMilestoneHours] = useState('');
  const [savingRules, setSavingRules] = useState(false);

  useEffect(() => {
    setRulesDraft(serviceHoursRules);
    setTargetHoursRaw(
      serviceHoursRules.officialTargetHours ? String(serviceHoursRules.officialTargetHours) : ''
    );
  }, [serviceHoursRules]);

  const volunteersByUid = useMemo(() => {
    const map = new Map<string, VolunteerProfile>();
    for (const v of volunteers) {
      if (v.uid) map.set(v.uid, v);
      if (v.volunteerId) map.set(v.volunteerId, v);
    }
    return map;
  }, [volunteers]);

  const eventsById = useMemo(() => {
    const map = new Map<string, NssEvent>();
    for (const e of events) map.set(e.id, e);
    return map;
  }, [events]);

  const pendingQueueCount = useMemo(
    () =>
      attendance.filter(
        (rec) =>
          resolveAttendanceVerificationStatus(rec) === 'Pending' &&
          isRecordEligibleForHours(rec, serviceHoursRules)
      ).length,
    [attendance, serviceHoursRules]
  );

  const filteredAttendance = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...attendance]
      .filter((rec) => {
        const ver = resolveAttendanceVerificationStatus(rec);
        if (statusFilter !== 'ALL' && ver !== statusFilter) return false;
        if (eventFilter !== 'ALL' && rec.eventId !== eventFilter) return false;
        if (dateFrom && rec.eventDate && rec.eventDate < dateFrom) return false;
        if (dateTo && rec.eventDate && rec.eventDate > dateTo) return false;
        if (q) {
          const vol = volunteersByUid.get(rec.uid);
          const hay = `${rec.volunteerName} ${rec.volunteerId || ''} ${vol?.volunteerId || ''} ${rec.eventTitle}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || '')));
  }, [attendance, statusFilter, eventFilter, dateFrom, dateTo, searchQuery, volunteersByUid]);

  const filteredPendingInView = useMemo(
    () =>
      filteredAttendance.filter(
        (r) =>
          resolveAttendanceVerificationStatus(r) === 'Pending' &&
          isRecordEligibleForHours(r, serviceHoursRules)
      ),
    [filteredAttendance, serviceHoursRules]
  );

  const filteredVolunteers = useMemo(() => {
    const q = volSearch.trim().toLowerCase();
    return volunteers.filter((v) => {
      if (!q) return true;
      return (
        v.fullName.toLowerCase().includes(q) ||
        v.volunteerId.toLowerCase().includes(q) ||
        v.department.toLowerCase().includes(q)
      );
    });
  }, [volunteers, volSearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return [...hourAuditLogs]
      .filter((log) => {
        if (auditActionFilter !== 'ALL' && log.action !== auditActionFilter) return false;
        if (!q) return true;
        const hay = `${log.volunteerName} ${log.volunteerId || ''} ${log.eventTitle || ''} ${log.reason} ${log.performedByEmail}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        return bSec - aSec;
      });
  }, [hourAuditLogs, auditActionFilter, auditSearch]);

  const openDecisionModal = (record: AttendanceRecord, mode: 'Approve' | 'Reject' | 'Correct') => {
    setActiveDecision({ record, mode });
    setDecisionHours(String(record.hoursCredited ?? 0));
    setDecisionStatus(record.status);
    setDecisionReason('');
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDecision) return;
    const { record, mode } = activeDecision;
    const reason = decisionReason.trim();
    if ((mode === 'Reject' || mode === 'Correct') && reason.length < 5) {
      onFeedback('Please enter a clear audit reason (minimum 5 characters).', true);
      return;
    }

    setBusyRecordId(record.id);
    try {
      const vol = volunteersByUid.get(record.uid) || null;
      const evt = eventsById.get(record.eventId) || null;
      await verifyAttendanceHoursRecord({
        record,
        decision: mode,
        hoursCredited: mode === 'Reject' ? 0 : Number(decisionHours),
        status: decisionStatus,
        reason: reason || undefined,
        event: evt,
        volunteer: vol,
        allAttendance: attendance,
        rules: serviceHoursRules,
        actorUid,
        actorEmail,
        actorRole,
      });
      await onRefresh();
      setActiveDecision(null);
      onFeedback(
        mode === 'Approve'
          ? `Approved ${decisionHours} hrs for ${record.volunteerName}.`
          : mode === 'Reject'
            ? `Rejected hours entry for ${record.volunteerName}.`
            : `Updated and audited hours for ${record.volunteerName}.`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update hours verification.', true);
    } finally {
      setBusyRecordId(null);
    }
  };

  const handleBulkApprove = async () => {
    if (filteredPendingInView.length === 0) return;
    setBulkBusy(true);
    try {
      const updated = await bulkApproveAttendanceRecords({
        records: filteredPendingInView,
        allAttendance: attendance,
        volunteersByUid,
        rules: serviceHoursRules,
        actorUid,
        actorEmail,
        actorRole,
      });
      await onRefresh();
      onFeedback(`Approved ${updated.length} pending service hours record(s).`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Bulk approval failed.', true);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVol) return;
    setSavingAdj(true);
    try {
      await updateVolunteerAdjustmentHours({
        volunteer: editingVol,
        attendance,
        newAdjustmentHours: Number(adjHoursInput),
        reason: adjReasonInput,
        rules: serviceHoursRules,
        actorUid,
        actorEmail,
        actorRole,
      });
      await onRefresh();
      setEditingVol(null);
      setAdjReasonInput('');
      onFeedback(`Adjustment hours updated and audited for ${editingVol.fullName}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save adjustment hours.', true);
    } finally {
      setSavingAdj(false);
    }
  };

  const handleToggleEligibleStatus = (status: 'Present' | 'Absent' | 'Excused') => {
    setRulesDraft((prev) => {
      const exists = prev.eligibleStatuses.includes(status);
      const next = exists
        ? prev.eligibleStatuses.filter((s) => s !== status)
        : [...prev.eligibleStatuses, status];
      return {
        ...prev,
        eligibleStatuses: next.length > 0 ? next : ['Present'],
      };
    });
  };

  const handleAddMilestone = () => {
    const hrs = Number(newMilestoneHours);
    if (!newMilestoneLabel.trim() || !Number.isFinite(hrs) || hrs <= 0) {
      onFeedback('Provide a milestone label and positive target hours.', true);
      return;
    }
    const ms: ServiceHourMilestone = {
      id: `ms_${Date.now().toString(36)}`,
      label: newMilestoneLabel.trim(),
      labelHi: newMilestoneLabelHi.trim() || undefined,
      targetHours: Math.round(hrs * 100) / 100,
    };
    setRulesDraft((prev) => ({
      ...prev,
      milestones: [...prev.milestones, ms].sort((a, b) => a.targetHours - b.targetHours),
    }));
    setNewMilestoneLabel('');
    setNewMilestoneLabelHi('');
    setNewMilestoneHours('');
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const parsedTarget = targetHoursRaw.trim() ? Number(targetHoursRaw.trim()) : null;
    if (parsedTarget !== null && (!Number.isFinite(parsedTarget) || parsedTarget <= 0)) {
      onFeedback('Optional unit target hours must be a positive number or left blank.', true);
      return;
    }

    setSavingRules(true);
    try {
      const nextRules = normalizeServiceHoursRules({
        ...rulesDraft,
        officialTargetHours: parsedTarget,
      });
      await saveServiceHoursRules({
        rules: nextRules,
        actorUid,
        actorEmail,
        actorRole,
      });
      await onRefresh();
      onFeedback('Official NSS GEC Godda Service Hours rules saved and logged.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to save unit rules.', true);
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Sub-Navigation + Pending Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap border border-slate-200 rounded-md overflow-hidden bg-white">
          {(
            [
              ['approvals', `Approvals & Ledger (${pendingQueueCount} Pending)`],
              ['adjustments', 'Volunteer Totals & Adjustments'],
              ['audit', `Audit History (${hourAuditLogs.length})`],
              ['rules', 'Rules & Settings'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`px-4 py-2 text-xs font-semibold ${
                subTab === key ? 'bg-[#14213D] text-white' : 'text-[#252525] hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `nss-approved-hours-${new Date().toISOString().slice(0, 10)}.csv`,
                'text/csv;charset=utf-8;',
                buildApprovedHoursCsv(attendance, volunteersByUid, serviceHoursRules)
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Approved CSV</span>
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `nss-approved-hours-${new Date().toISOString().slice(0, 10)}.xls`,
                'application/vnd.ms-excel;charset=utf-8;',
                buildApprovedHoursExcelXml(attendance, volunteersByUid, serviceHoursRules)
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-md hover:bg-emerald-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Excel (.xls)</span>
          </button>
        </div>
      </div>

      {/* ================================================================== */}
      {/* SUB-TAB 1: APPROVALS & LEDGER                                      */}
      {/* ================================================================== */}
      {subTab === 'approvals' && (
        <div className="space-y-4">
          {filteredPendingInView.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-950">
                <Hourglass className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  <strong>{filteredPendingInView.length}</strong> attendance record(s) match your view and await officer approval before counting toward volunteer totals.
                </span>
              </div>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkApprove()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-md hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {bulkBusy
                    ? 'Approving...'
                    : `Bulk Approve Pending (${filteredPendingInView.length})`}
                </span>
              </button>
            </div>
          )}

          {/* Decision / Correction Form Panel */}
          {activeDecision && (
            <form
              onSubmit={handleConfirmDecision}
              className="bg-white border-2 border-[#14213D] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D71920]">
                    {activeDecision.mode === 'Approve'
                      ? 'Approve Service Hours'
                      : activeDecision.mode === 'Reject'
                        ? 'Reject Service Hours Entry'
                        : 'Edit / Correct Verified Hours'}
                  </p>
                  <h3 className="font-heading text-base font-bold text-[#14213D]">
                    {activeDecision.record.volunteerName} — {activeDecision.record.eventTitle} (
                    {activeDecision.record.eventDate})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDecision(null)}
                  className="text-xs font-semibold text-[#6B7280] hover:text-[#14213D]"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    Attendance Status
                  </label>
                  <select
                    value={decisionStatus}
                    disabled={activeDecision.mode === 'Reject'}
                    onChange={(e) =>
                      setDecisionStatus(e.target.value as 'Present' | 'Absent' | 'Excused')
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                  >
                    <option value="Present">Present</option>
                    <option value="Excused">Excused</option>
                    <option value="Absent">Absent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    Hours Credited (Max {serviceHoursRules.maxHoursPerEvent} hrs)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={serviceHoursRules.maxHoursPerEvent}
                    step={serviceHoursRules.allowPartialHours ? 0.5 : 1}
                    disabled={activeDecision.mode === 'Reject'}
                    value={activeDecision.mode === 'Reject' ? '0' : decisionHours}
                    onChange={(e) => setDecisionHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-100 tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    {activeDecision.mode === 'Approve'
                      ? 'Verification Note (Optional)'
                      : 'Mandatory Audit Reason * (min 5 chars)'}
                  </label>
                  <input
                    type="text"
                    required={activeDecision.mode !== 'Approve'}
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder={
                      activeDecision.mode === 'Reject'
                        ? 'e.g. Duplicate mark / did not stay for camp duration'
                        : activeDecision.mode === 'Correct'
                          ? 'e.g. Adjusted from 4h to 6h per sign-in sheet'
                          : 'Optional note for volunteer ledger'
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDecision(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyRecordId === activeDecision.record.id}
                  className={`px-4 py-2 text-xs font-semibold text-white rounded-md disabled:opacity-50 ${
                    activeDecision.mode === 'Reject'
                      ? 'bg-[#D71920] hover:bg-[#B51218]'
                      : 'bg-[#14213D] hover:bg-[#1E3158]'
                  }`}
                >
                  {busyRecordId === activeDecision.record.id
                    ? 'Saving...'
                    : activeDecision.mode === 'Approve'
                      ? 'Confirm Approval'
                      : activeDecision.mode === 'Reject'
                        ? 'Confirm Rejection'
                        : 'Save Audited Correction'}
                </button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2.5" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search volunteer / ID / event..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | HourVerificationStatus)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Verification Statuses</option>
              <option value="Pending">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Events</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title} ({evt.date})
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Filter from date"
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Filter to date"
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            />
          </div>

          {/* Ledger Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Volunteer</th>
                    <th className="px-4 py-3">Event & Category</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3">Verification</th>
                    <th className="px-4 py-3 text-right">Hours</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#6B7280]">
                        No attendance or service hours records match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAttendance.map((rec) => {
                      const verStatus = resolveAttendanceVerificationStatus(rec);
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#14213D]">{rec.volunteerName}</p>
                            <p className="font-mono text-[11px] text-[#6B7280]">
                              {rec.volunteerId || rec.uid.slice(0, 12)}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#14213D]">
                              {rec.eventTitle}
                              {rec.isCorrected && (
                                <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 rounded">
                                  Corrected
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#6B7280]">
                              {rec.eventCategory || 'General NSS Service'}
                            </p>
                            {(rec.lastCorrectionReason || rec.verificationNote) && (
                              <p className="text-[11px] text-[#4B5563] mt-0.5 italic">
                                Note: {rec.lastCorrectionReason || rec.verificationNote}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums text-[#6B7280] whitespace-nowrap">
                            {rec.eventDate}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#252525]">
                            {rec.status}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${
                                verStatus === 'Approved'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : verStatus === 'Rejected'
                                    ? 'bg-red-50 text-[#D71920] border border-red-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {verStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                            {rec.hoursCredited} hrs
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                            {verStatus !== 'Approved' && (
                              <button
                                type="button"
                                onClick={() => openDecisionModal(rec, 'Approve')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800"
                              >
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                <span>Approve</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openDecisionModal(rec, 'Correct')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-300 text-[#14213D] rounded hover:bg-slate-100"
                            >
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            {verStatus !== 'Rejected' && (
                              <button
                                type="button"
                                onClick={() => openDecisionModal(rec, 'Reject')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-red-50 text-[#D71920] border border-red-200 rounded hover:bg-red-100"
                              >
                                <XCircle className="w-3 h-3" aria-hidden="true" />
                                <span>Reject</span>
                              </button>
                            )}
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
      )}

      {/* ================================================================== */}
      {/* SUB-TAB 2: VOLUNTEER TOTALS & ADJUSTMENTS                          */}
      {/* ================================================================== */}
      {subTab === 'adjustments' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#4B5563]">
              <Users className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
              <span>
                View verified event totals vs pending hours per volunteer, or update prior/camp adjustment credits with a mandatory audit reason.
              </span>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2.5" aria-hidden="true" />
              <input
                type="search"
                value={volSearch}
                onChange={(e) => setVolSearch(e.target.value)}
                placeholder="Search Volunteer Name / ID..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
          </div>

          {editingVol && (
            <form
              onSubmit={handleSaveAdjustment}
              className="bg-white border-2 border-[#14213D] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D71920]">
                    Update Prior / Special Camp Adjustment Hours
                  </p>
                  <h3 className="font-heading text-base font-bold text-[#14213D]">
                    {editingVol.fullName} ({editingVol.volunteerId})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingVol(null)}
                  className="text-xs text-[#6B7280] hover:text-[#14213D]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    Adjustment Hours (0–1000)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    step={0.5}
                    value={adjHoursInput}
                    onChange={(e) => setAdjHoursInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    Mandatory Audit Reason * (min 5 chars)
                  </label>
                  <input
                    type="text"
                    required
                    value={adjReasonInput}
                    onChange={(e) => setAdjReasonInput(e.target.value)}
                    placeholder="e.g. 7-Day Special Camp completion credit verified by PO register"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingVol(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdj}
                  className="px-4 py-2 text-xs font-semibold bg-[#14213D] text-white rounded-md hover:bg-[#1E3158] disabled:opacity-50"
                >
                  {savingAdj ? 'Saving...' : 'Save & Audit Adjustment'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Volunteer</th>
                    <th className="px-4 py-3">Dept / Batch</th>
                    <th className="px-4 py-3 text-right">Approved Events</th>
                    <th className="px-4 py-3 text-right">Event Hrs</th>
                    <th className="px-4 py-3 text-right">Adjustments</th>
                    <th className="px-4 py-3 text-right">Total Approved</th>
                    <th className="px-4 py-3 text-right">Pending</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredVolunteers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-[#6B7280]">
                        No volunteers match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredVolunteers.map((vol) => {
                      const dash = computeVolunteerHoursDashboard({
                        volunteer: vol,
                        attendance,
                        rules: serviceHoursRules,
                      });
                      return (
                        <tr key={vol.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#14213D]">{vol.fullName}</p>
                            <p className="font-mono text-[11px] text-[#6B7280]">{vol.volunteerId}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6B7280]">
                            {vol.department} · {vol.batch}
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums">
                            {dash.eventsAttended}
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums">
                            {dash.attendanceHours} hrs
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums">
                            {dash.adjustmentHours} hrs
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#14213D] tabular-nums">
                            {dash.totalHours} hrs
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums text-amber-800">
                            {dash.pendingCount > 0
                              ? `${dash.pendingHours} hrs (${dash.pendingCount})`
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVol(vol);
                                setAdjHoursInput(String(vol.adjustmentHours || 0));
                                setAdjReasonInput('');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:underline"
                            >
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit Adjustment</span>
                            </button>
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
      )}

      {/* ================================================================== */}
      {/* SUB-TAB 3: IMMUTABLE AUDIT HISTORY                                 */}
      {/* ================================================================== */}
      {subTab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2.5" aria-hidden="true" />
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search by volunteer, event, reason, or officer email..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <select
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Audit Actions</option>
              <option value="ATTENDANCE_RECORDED">Attendance Recorded</option>
              <option value="HOURS_APPROVED">Hours Approved</option>
              <option value="HOURS_REJECTED">Hours Rejected</option>
              <option value="HOURS_CORRECTED">Hours Corrected</option>
              <option value="ADJUSTMENT_UPDATED">Adjustment Updated</option>
              <option value="RULES_UPDATED">Rules Updated</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Subject / Volunteer</th>
                    <th className="px-4 py-3">Hours Transition</th>
                    <th className="px-4 py-3">Audit Reason</th>
                    <th className="px-4 py-3">Performed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#6B7280]">
                        No audit log entries found.
                      </td>
                    </tr>
                  ) : (
                    filteredAuditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-xs text-[#6B7280] whitespace-nowrap">
                          {formatAuditTime(log.createdAt)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-[#14213D] border border-slate-200">
                            <History className="w-3 h-3 text-[#D71920]" aria-hidden="true" />
                            <span>{log.action.replace(/_/g, ' ')}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-semibold text-[#14213D]">{log.volunteerName}</p>
                          <p className="text-[#6B7280]">
                            {log.volunteerId || log.eventTitle || log.targetUid}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold tabular-nums text-[#14213D]">
                          {log.previousHours !== undefined ? `${log.previousHours} → ` : ''}
                          {log.newHours} hrs
                          {log.newStatus && (
                            <span className="block text-[11px] font-normal text-[#6B7280]">
                              {log.previousStatus ? `${log.previousStatus} → ` : ''}
                              {log.newStatus}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#4B5563] max-w-xs">{log.reason}</td>
                        <td className="px-4 py-3 text-xs text-[#6B7280]">
                          <p className="font-medium text-[#14213D]">{log.performedByEmail}</p>
                          <p className="uppercase text-[10px]">{log.performedByRole.replace(/_/g, ' ')}</p>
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

      {/* ================================================================== */}
      {/* SUB-TAB 4: SERVICE HOURS RULES & TARGETS (SUPER ADMIN ONLY)        */}
      {/* ================================================================== */}
      {subTab === 'rules' && (
        <form
          onSubmit={handleSaveRules}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-heading text-lg font-bold text-[#14213D] flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                <span>NSS Unit Service Hours Rules & Optional Target</span>
              </h3>
              <p className="text-xs text-[#6B7280] mt-1">
                Configure per-event caps, approval workflow, eligible attendance statuses, and optional official unit target/milestones.
              </p>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border ${
                isSuperAdmin
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              {isSuperAdmin ? (
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isSuperAdmin
                  ? 'Super Admin Editable'
                  : 'Read-Only View (Super Admin Only to Edit)'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">
                Default Hours per Event
              </label>
              <input
                type="number"
                min={0.5}
                max={rulesDraft.maxHoursPerEvent}
                step={0.5}
                disabled={!isSuperAdmin}
                value={rulesDraft.defaultEventHours}
                onChange={(e) =>
                  setRulesDraft((prev) => ({
                    ...prev,
                    defaultEventHours: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">
                Max Hours Allowed per Single Event (1–{ABSOLUTE_MAX_EVENT_HOURS})
              </label>
              <input
                type="number"
                min={1}
                max={ABSOLUTE_MAX_EVENT_HOURS}
                step={1}
                disabled={!isSuperAdmin}
                value={rulesDraft.maxHoursPerEvent}
                onChange={(e) =>
                  setRulesDraft((prev) => ({
                    ...prev,
                    maxHoursPerEvent: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">
                Eligible Attendance Statuses
              </label>
              <div className="flex flex-wrap gap-3 pt-1.5">
                {(['Present', 'Excused', 'Absent'] as const).map((st) => (
                  <label key={st} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#252525]">
                    <input
                      type="checkbox"
                      disabled={!isSuperAdmin}
                      checked={rulesDraft.eligibleStatuses.includes(st)}
                      onChange={() => handleToggleEligibleStatus(st)}
                    />
                    <span>{st}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#F8FAFC] p-4 rounded-lg border border-slate-200">
            <label className="flex items-start gap-2.5 text-xs text-[#252525]">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={rulesDraft.requireApproval}
                onChange={(e) =>
                  setRulesDraft((prev) => ({ ...prev, requireApproval: e.target.checked }))
                }
                className="mt-0.5"
              />
              <span>
                <strong className="block text-[#14213D]">Require Officer Approval Workflow</strong>
                New attendance marks default to &ldquo;Pending&rdquo; until explicitly approved. Pending hours are excluded from volunteer Approved totals.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#252525]">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={rulesDraft.allowPartialHours}
                onChange={(e) =>
                  setRulesDraft((prev) => ({ ...prev, allowPartialHours: e.target.checked }))
                }
                className="mt-0.5"
              />
              <span>
                <strong className="block text-[#14213D]">Allow Partial / Fractional Hours (e.g. 1.5, 2.5 hrs)</strong>
                Disable to restrict all new hours entries to whole integers only.
              </span>
            </label>
          </div>

          {/* Optional Official Target Configuration */}
          <div className="border-t border-slate-100 pt-5 space-y-4">
            <div>
              <h4 className="font-heading text-sm font-bold text-[#14213D]">
                Optional Official Unit Service Target & Milestones
              </h4>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Leave target hours blank to keep progress targets unconfigured (the My Hours portal never assumes unconfigured 120/240 defaults).
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">
                  Official Target Hours (Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  disabled={!isSuperAdmin}
                  value={targetHoursRaw}
                  onChange={(e) => setTargetHoursRaw(e.target.value)}
                  placeholder="Leave blank if unconfigured"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">
                  Target Label (English)
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={rulesDraft.officialTargetLabel || ''}
                  onChange={(e) =>
                    setRulesDraft((prev) => ({ ...prev, officialTargetLabel: e.target.value }))
                  }
                  placeholder="e.g. Official Unit Annual Target"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">
                  Target Label (Hindi)
                </label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={rulesDraft.officialTargetLabelHi || ''}
                  onChange={(e) =>
                    setRulesDraft((prev) => ({ ...prev, officialTargetLabelHi: e.target.value }))
                  }
                  placeholder="e.g. इकाई वार्षिक सेवा लक्ष्य"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-100"
                />
              </div>
            </div>

            {/* Dynamic Milestones */}
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 space-y-3">
              <p className="text-xs font-semibold text-[#14213D]">Optional Configured Milestones</p>
              {rulesDraft.milestones.length > 0 && (
                <div className="space-y-2">
                  {rulesDraft.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded border border-slate-200 text-xs"
                    >
                      <span>
                        <strong className="text-[#14213D]">{ms.label}</strong>
                        {ms.labelHi ? ` (${ms.labelHi})` : ''} —{' '}
                        <span className="font-semibold text-[#D71920] tabular-nums">
                          {ms.targetHours} hrs
                        </span>
                      </span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setRulesDraft((prev) => ({
                              ...prev,
                              milestones: prev.milestones.filter((m) => m.id !== ms.id),
                            }))
                          }
                          className="text-[#D71920] hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isSuperAdmin && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                  <input
                    type="text"
                    value={newMilestoneLabel}
                    onChange={(e) => setNewMilestoneLabel(e.target.value)}
                    placeholder="Milestone label (EN)"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="text"
                    value={newMilestoneLabelHi}
                    onChange={(e) => setNewMilestoneLabelHi(e.target.value)}
                    placeholder="Label (Hindi, optional)"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={newMilestoneHours}
                    onChange={(e) => setNewMilestoneHours(e.target.value)}
                    placeholder="Target hrs"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddMilestone}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-[#14213D] text-white text-xs font-semibold rounded hover:bg-[#1E3158]"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Milestone</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">
              Volunteer Policy Note (shown in My Hours Ledger)
            </label>
            <textarea
              rows={2}
              disabled={!isSuperAdmin}
              value={rulesDraft.correctionPolicyNote || ''}
              onChange={(e) =>
                setRulesDraft((prev) => ({ ...prev, correctionPolicyNote: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-100"
            />
          </div>

          {isSuperAdmin && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingRules}
                className="px-5 py-2.5 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
              >
                {savingRules ? 'Saving Rules...' : 'Save Unit Service Hours Rules'}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
