import type {
  AttendanceRecord,
  HourAuditAction,
  HourAuditLog,
  HourVerificationStatus,
  NssEvent,
  PublicVolunteerHoursLedger,
  PublicVolunteerHoursRecord,
  ServiceHourFilterState,
  ServiceHourMilestone,
  ServiceHoursRulesConfig,
  UserRole,
  VerifiedHourRecord,
  VolunteerProfile,
} from '../types/nss.js';
import { buildCsvContent, normalizeVolunteerIdInput } from './validation.js';

export const MAX_LEDGER_RECORDS = 100;
export const ABSOLUTE_MAX_EVENT_HOURS = 120;

export const DEFAULT_SERVICE_HOURS_RULES: ServiceHoursRulesConfig = {
  maxHoursPerEvent: 40,
  defaultEventHours: 4,
  eligibleStatuses: ['Present'],
  requireApproval: true,
  allowPartialHours: true,
  officialTargetHours: null,
  officialTargetLabel: '',
  officialTargetLabelHi: '',
  milestones: [],
  correctionPolicyNote:
    'Attendance marks await officer approval before hours count toward verified totals. Any correction requires an administrative audit reason.',
};

export const NSS_ACTIVITY_CATEGORIES = [
  'Community Outreach',
  'Swachh Bharat / Cleanliness',
  'Blood Donation & Health',
  'Tree Plantation & Environment',
  'Digital & Rural Literacy',
  'Disaster Relief & First Aid',
  'National Integration & Camp',
  'General NSS Service',
] as const;

export function canManageServiceHours(role: UserRole | null | undefined): boolean {
  return role === 'super_admin' || role === 'admin' || role === 'programme_officer';
}

export function canModifyServiceHoursRules(role: UserRole | null | undefined): boolean {
  return role === 'super_admin';
}

export function normalizeServiceHoursRules(
  raw: Partial<ServiceHoursRulesConfig> | null | undefined
): ServiceHoursRulesConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SERVICE_HOURS_RULES, milestones: [] };
  }

  const maxHoursPerEvent = Math.min(
    ABSOLUTE_MAX_EVENT_HOURS,
    Math.max(1, Number.isFinite(Number(raw.maxHoursPerEvent)) ? Number(raw.maxHoursPerEvent) : 40)
  );
  const defaultEventHours = Math.min(
    maxHoursPerEvent,
    Math.max(0.5, Number.isFinite(Number(raw.defaultEventHours)) ? Number(raw.defaultEventHours) : 4)
  );

  const validStatusSet = new Set<'Present' | 'Absent' | 'Excused'>(['Present', 'Absent', 'Excused']);
  const eligibleStatuses = Array.isArray(raw.eligibleStatuses)
    ? Array.from(
        new Set(
          raw.eligibleStatuses.filter((s): s is 'Present' | 'Absent' | 'Excused' =>
            validStatusSet.has(s as 'Present' | 'Absent' | 'Excused')
          )
        )
      )
    : (['Present'] as Array<'Present' | 'Absent' | 'Excused'>);

  const rawTarget = raw.officialTargetHours;
  const officialTargetHours =
    rawTarget !== null && rawTarget !== undefined && Number.isFinite(Number(rawTarget)) && Number(rawTarget) > 0
      ? Math.min(2000, Math.round(Number(rawTarget) * 100) / 100)
      : null;

  const milestones: ServiceHourMilestone[] = Array.isArray(raw.milestones)
    ? raw.milestones
        .filter((m) => m && typeof m.label === 'string' && m.label.trim().length > 0 && Number(m.targetHours) > 0)
        .slice(0, 8)
        .map((m, idx) => ({
          id: String(m.id || `ms_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || `ms_${idx + 1}`,
          label: String(m.label).trim().slice(0, 100),
          labelHi: typeof m.labelHi === 'string' ? m.labelHi.trim().slice(0, 100) : undefined,
          targetHours: Math.min(2000, Math.round(Number(m.targetHours) * 100) / 100),
        }))
        .sort((a, b) => a.targetHours - b.targetHours)
    : [];

  return {
    maxHoursPerEvent: Math.round(maxHoursPerEvent * 100) / 100,
    defaultEventHours: Math.round(defaultEventHours * 100) / 100,
    eligibleStatuses: eligibleStatuses.length > 0 ? eligibleStatuses : ['Present'],
    requireApproval: raw.requireApproval !== undefined ? Boolean(raw.requireApproval) : true,
    allowPartialHours: raw.allowPartialHours !== undefined ? Boolean(raw.allowPartialHours) : true,
    officialTargetHours,
    officialTargetLabel: typeof raw.officialTargetLabel === 'string' ? raw.officialTargetLabel.trim().slice(0, 120) : '',
    officialTargetLabelHi:
      typeof raw.officialTargetLabelHi === 'string' ? raw.officialTargetLabelHi.trim().slice(0, 120) : '',
    milestones,
    correctionPolicyNote:
      typeof raw.correctionPolicyNote === 'string' && raw.correctionPolicyNote.trim()
        ? raw.correctionPolicyNote.trim().slice(0, 400)
        : DEFAULT_SERVICE_HOURS_RULES.correctionPolicyNote,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    updatedAt: raw.updatedAt,
  };
}

export function resolveAttendanceVerificationStatus(
  rec: Pick<AttendanceRecord, 'verificationStatus' | 'status'>
): HourVerificationStatus {
  if (
    rec.verificationStatus === 'Pending' ||
    rec.verificationStatus === 'Approved' ||
    rec.verificationStatus === 'Rejected'
  ) {
    return rec.verificationStatus;
  }
  // Legacy attendance records created before the verification workflow were marked directly by Admin/PO.
  return 'Approved';
}

export function isRecordEligibleForHours(
  rec: Pick<AttendanceRecord, 'status'>,
  rules: ServiceHoursRulesConfig = DEFAULT_SERVICE_HOURS_RULES
): boolean {
  const eligible = rules.eligibleStatuses.length > 0 ? rules.eligibleStatuses : ['Present'];
  return eligible.includes(rec.status);
}

export function validateServiceHourEntry(params: {
  status: 'Present' | 'Absent' | 'Excused';
  hoursCredited: number;
  rules?: ServiceHoursRulesConfig;
  event?: Pick<NssEvent, 'allocatedHours' | 'maxHours'> | null;
  requiresReason?: boolean;
  reason?: string;
}): {
  valid: boolean;
  normalizedHours: number;
  effectiveMaxHours: number;
  error?: string;
} {
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : DEFAULT_SERVICE_HOURS_RULES;
  const eventCap =
    params.event?.maxHours && Number.isFinite(Number(params.event.maxHours)) && Number(params.event.maxHours) > 0
      ? Number(params.event.maxHours)
      : rules.maxHoursPerEvent;
  const effectiveMaxHours = Math.min(rules.maxHoursPerEvent, eventCap);

  if (params.requiresReason) {
    const cleanReason = String(params.reason || '').trim();
    if (cleanReason.length < 5 || cleanReason.length > 400) {
      return {
        valid: false,
        normalizedHours: 0,
        effectiveMaxHours,
        error: 'A clear reason (5–400 characters) is required for rejecting or correcting service hours.',
      };
    }
  }

  const eligible = rules.eligibleStatuses.includes(params.status);
  if (!eligible) {
    return {
      valid: true,
      normalizedHours: 0,
      effectiveMaxHours,
    };
  }

  const rawHours = Number(params.hoursCredited);
  if (!Number.isFinite(rawHours) || rawHours < 0) {
    return {
      valid: false,
      normalizedHours: 0,
      effectiveMaxHours,
      error: 'Service hours must be a non-negative number.',
    };
  }

  const rounded = Math.round(rawHours * 100) / 100;
  if (!rules.allowPartialHours && !Number.isInteger(rounded)) {
    return {
      valid: false,
      normalizedHours: rounded,
      effectiveMaxHours,
      error: 'Whole-number hours are required under the active NSS unit rules.',
    };
  }

  if (rounded > effectiveMaxHours) {
    return {
      valid: false,
      normalizedHours: rounded,
      effectiveMaxHours,
      error: `Hours cannot exceed the maximum limit of ${effectiveMaxHours} hrs for this event.`,
    };
  }

  return {
    valid: true,
    normalizedHours: rounded,
    effectiveMaxHours,
  };
}

export interface NormalizedAttendanceItem extends AttendanceRecord {
  resolvedVerificationStatus: HourVerificationStatus;
  eligibleForCredit: boolean;
  effectiveApprovedHours: number;
  effectivePendingHours: number;
  resolvedCategory: string;
  resolvedYear: string;
  resolvedMonthKey: string;
}

export interface BreakdownBucket {
  key: string;
  label: string;
  hours: number;
  eventsCount: number;
  pendingHours: number;
}

export interface VolunteerHoursDashboardSummary {
  attendanceHours: number;
  adjustmentHours: number;
  totalHours: number;
  pendingHours: number;
  pendingCount: number;
  rejectedCount: number;
  eventsAttended: number;
  lastUpdatedIso: string | null;
  yearlyBreakdown: BreakdownBucket[];
  monthlyBreakdown: BreakdownBucket[];
  categoryBreakdown: BreakdownBucket[];
  recentActivities: NormalizedAttendanceItem[];
  filteredRecords: NormalizedAttendanceItem[];
  allNormalizedRecords: NormalizedAttendanceItem[];
  categoriesAvailable: string[];
  yearsAvailable: string[];
  records: VerifiedHourRecord[];
}

function extractTimestampIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isFinite(t) ? new Date(t).toISOString() : null;
  }
  if (typeof value === 'object') {
    const obj = value as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      return obj.toDate().toISOString();
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return new Date(obj.seconds * 1000).toISOString();
    }
  }
  return null;
}

function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-');
  if (parts.length !== 2) return monthKey;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(year)) return monthKey;
  return `${names[monthIdx]} ${year}`;
}

export function matchAttendanceForVolunteer(
  volunteer: Pick<VolunteerProfile, 'uid' | 'volunteerId'>,
  attendance: AttendanceRecord[]
): AttendanceRecord[] {
  const normalizedVolId = volunteer.volunteerId ? normalizeVolunteerIdInput(volunteer.volunteerId) : '';
  // Deduplicate cleanly by eventId (if present) or record id, keeping latest updated timestamp/record
  const byEventOrId = new Map<string, AttendanceRecord>();
  for (const rec of attendance) {
    const recVolId = rec.volunteerId ? normalizeVolunteerIdInput(rec.volunteerId) : '';
    const recUidNormalized = rec.uid ? normalizeVolunteerIdInput(rec.uid) : '';
    const matchesByUid = Boolean(volunteer.uid && rec.uid === volunteer.uid);
    const matchesByVolId = Boolean(normalizedVolId && recVolId === normalizedVolId);
    const matchesUidFallback = Boolean(normalizedVolId && recUidNormalized === normalizedVolId);
    if (!matchesByUid && !matchesByVolId && !matchesUidFallback) {
      continue;
    }
    const dedupKey = rec.eventId ? `evt:${rec.eventId}` : `id:${rec.id}`;
    const existing = byEventOrId.get(dedupKey);
    if (!existing) {
      byEventOrId.set(dedupKey, rec);
    } else {
      const existingIso = extractTimestampIso(existing.updatedAt) || existing.verifiedAt || existing.eventDate || '';
      const incomingIso = extractTimestampIso(rec.updatedAt) || rec.verifiedAt || rec.eventDate || '';
      if (incomingIso >= existingIso) {
        byEventOrId.set(dedupKey, rec);
      }
    }
  }
  return Array.from(byEventOrId.values()).sort((a, b) =>
    String(b.eventDate || '').localeCompare(String(a.eventDate || ''))
  );
}

export function computeVolunteerHoursDashboard(params: {
  volunteer: Pick<VolunteerProfile, 'uid' | 'volunteerId' | 'adjustmentHours' | 'updatedAt'>;
  attendance: AttendanceRecord[];
  eventsById?: Map<string, NssEvent>;
  adjustmentHours?: number;
  rules?: ServiceHoursRulesConfig;
  filters?: Partial<ServiceHourFilterState>;
}): VolunteerHoursDashboardSummary {
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : DEFAULT_SERVICE_HOURS_RULES;
  const matched = matchAttendanceForVolunteer(params.volunteer, params.attendance);

  const rawAdjustment =
    params.adjustmentHours !== undefined
      ? params.adjustmentHours
      : Number(params.volunteer.adjustmentHours || 0);
  const adjustmentHours = Math.min(
    1000,
    Math.max(0, Number.isFinite(rawAdjustment) ? Math.round(rawAdjustment * 100) / 100 : 0)
  );

  let attendanceHours = 0;
  let pendingHours = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let eventsAttended = 0;
  let latestTimestampMs = 0;

  const volUpdatedIso = extractTimestampIso(params.volunteer.updatedAt);
  if (volUpdatedIso) {
    latestTimestampMs = Math.max(latestTimestampMs, Date.parse(volUpdatedIso));
  }

  const yearMap = new Map<string, BreakdownBucket>();
  const monthMap = new Map<string, BreakdownBucket>();
  const categoryMap = new Map<string, BreakdownBucket>();
  const categoriesSet = new Set<string>();
  const yearsSet = new Set<string>();

  const allNormalizedRecords: NormalizedAttendanceItem[] = matched.map((rec) => {
    const resolvedVerificationStatus = resolveAttendanceVerificationStatus(rec);
    const eligibleForCredit = isRecordEligibleForHours(rec, rules);
    const rawHrs = Math.min(ABSOLUTE_MAX_EVENT_HOURS, Math.max(0, Number(rec.hoursCredited || 0)));
    const safeHrs = Number.isFinite(rawHrs) ? Math.round(rawHrs * 100) / 100 : 0;

    const linkedEvent = params.eventsById?.get(rec.eventId);
    const resolvedCategory =
      (rec.eventCategory && rec.eventCategory.trim()) ||
      (linkedEvent?.activityCategory && linkedEvent.activityCategory.trim()) ||
      'General NSS Service';

    const dateStr = String(rec.eventDate || '').trim();
    const yearMatch = /^(\d{4})/.exec(dateStr);
    const monthMatch = /^(\d{4}-\d{2})/.exec(dateStr);
    const resolvedYear = yearMatch ? yearMatch[1] : 'Other';
    const resolvedMonthKey = monthMatch ? monthMatch[1] : 'Other';

    categoriesSet.add(resolvedCategory);
    if (resolvedYear !== 'Other') yearsSet.add(resolvedYear);

    const recTsIso = extractTimestampIso(rec.updatedAt) || rec.verifiedAt || extractTimestampIso(rec.createdAt);
    if (recTsIso) {
      latestTimestampMs = Math.max(latestTimestampMs, Date.parse(recTsIso));
    }

    const isApprovedEligible = resolvedVerificationStatus === 'Approved' && eligibleForCredit;
    const isPendingEligible = resolvedVerificationStatus === 'Pending' && eligibleForCredit;

    if (isApprovedEligible) {
      eventsAttended += 1;
      attendanceHours += safeHrs;
    } else if (resolvedVerificationStatus === 'Pending') {
      pendingCount += 1;
      if (eligibleForCredit) {
        pendingHours += safeHrs;
      }
    } else if (resolvedVerificationStatus === 'Rejected') {
      rejectedCount += 1;
    }

    const effectiveApprovedHours = isApprovedEligible ? safeHrs : 0;
    const effectivePendingHours = isPendingEligible ? safeHrs : 0;

    // Populate breakdowns (strictly separating approved vs pending)
    if (isApprovedEligible || isPendingEligible) {
      const yrBucket = yearMap.get(resolvedYear) || {
        key: resolvedYear,
        label: resolvedYear,
        hours: 0,
        eventsCount: 0,
        pendingHours: 0,
      };
      yrBucket.hours = Math.round((yrBucket.hours + effectiveApprovedHours) * 100) / 100;
      yrBucket.pendingHours = Math.round((yrBucket.pendingHours + effectivePendingHours) * 100) / 100;
      if (isApprovedEligible) yrBucket.eventsCount += 1;
      yearMap.set(resolvedYear, yrBucket);

      if (resolvedMonthKey !== 'Other') {
        const moBucket = monthMap.get(resolvedMonthKey) || {
          key: resolvedMonthKey,
          label: formatMonthLabel(resolvedMonthKey),
          hours: 0,
          eventsCount: 0,
          pendingHours: 0,
        };
        moBucket.hours = Math.round((moBucket.hours + effectiveApprovedHours) * 100) / 100;
        moBucket.pendingHours = Math.round((moBucket.pendingHours + effectivePendingHours) * 100) / 100;
        if (isApprovedEligible) moBucket.eventsCount += 1;
        monthMap.set(resolvedMonthKey, moBucket);
      }

      const catBucket = categoryMap.get(resolvedCategory) || {
        key: resolvedCategory,
        label: resolvedCategory,
        hours: 0,
        eventsCount: 0,
        pendingHours: 0,
      };
      catBucket.hours = Math.round((catBucket.hours + effectiveApprovedHours) * 100) / 100;
      catBucket.pendingHours = Math.round((catBucket.pendingHours + effectivePendingHours) * 100) / 100;
      if (isApprovedEligible) catBucket.eventsCount += 1;
      categoryMap.set(resolvedCategory, catBucket);
    }

    return {
      ...rec,
      resolvedVerificationStatus,
      eligibleForCredit,
      effectiveApprovedHours,
      effectivePendingHours,
      resolvedCategory,
      resolvedYear,
      resolvedMonthKey,
    };
  });

  attendanceHours = Math.min(2000, Math.round(attendanceHours * 100) / 100);
  pendingHours = Math.min(2000, Math.round(pendingHours * 100) / 100);
  const totalHours = Math.min(3000, Math.round((attendanceHours + adjustmentHours) * 100) / 100);

  const f = params.filters || {};
  const filteredRecords = allNormalizedRecords.filter((rec) => {
    if (f.year && f.year !== 'All' && rec.resolvedYear !== f.year) return false;
    if (f.category && f.category !== 'All' && rec.resolvedCategory !== f.category) return false;
    if (f.verificationStatus && f.verificationStatus !== 'All' && rec.resolvedVerificationStatus !== f.verificationStatus) {
      return false;
    }
    if (f.dateFrom && rec.eventDate && rec.eventDate < f.dateFrom) return false;
    if (f.dateTo && rec.eventDate && rec.eventDate > f.dateTo) return false;
    return true;
  });

  const yearlyBreakdown = Array.from(yearMap.values()).sort((a, b) => b.key.localeCompare(a.key));
  const monthlyBreakdown = Array.from(monthMap.values())
    .sort((a, b) => b.key.localeCompare(a.key))
    .slice(0, 12);
  const categoryBreakdown = Array.from(categoryMap.values()).sort((a, b) => b.hours - a.hours);

  const records: VerifiedHourRecord[] = allNormalizedRecords.slice(0, MAX_LEDGER_RECORDS).map((rec) => ({
    eventId: rec.eventId,
    eventTitle: String(rec.eventTitle || 'NSS Activity').slice(0, 180),
    eventCategory: rec.resolvedCategory,
    eventDate: String(rec.eventDate || '').slice(0, 30),
    status: rec.status,
    hoursCredited: rec.effectiveApprovedHours,
    verificationStatus: rec.resolvedVerificationStatus,
    verificationNote: rec.verificationNote,
    verifiedByName: rec.verifiedByName,
  }));

  return {
    attendanceHours,
    adjustmentHours,
    totalHours,
    pendingHours,
    pendingCount,
    rejectedCount,
    eventsAttended: Math.min(500, eventsAttended),
    lastUpdatedIso: latestTimestampMs > 0 ? new Date(latestTimestampMs).toISOString() : null,
    yearlyBreakdown,
    monthlyBreakdown,
    categoryBreakdown,
    recentActivities: allNormalizedRecords.slice(0, 5),
    filteredRecords,
    allNormalizedRecords,
    categoriesAvailable: Array.from(categoriesSet).sort((a, b) => a.localeCompare(b)),
    yearsAvailable: Array.from(yearsSet).sort((a, b) => b.localeCompare(a)),
    records,
  };
}

// Backward-compatible alias for any callers expecting computeVolunteerHoursSummary shape
export function computeVolunteerHoursSummary(params: {
  volunteer: VolunteerProfile;
  attendance: AttendanceRecord[];
  adjustmentHours?: number;
  rules?: ServiceHoursRulesConfig;
}) {
  const dashboard = computeVolunteerHoursDashboard(params);
  return {
    attendanceHours: dashboard.attendanceHours,
    adjustmentHours: dashboard.adjustmentHours,
    totalHours: dashboard.totalHours,
    eventsAttended: dashboard.eventsAttended,
    pendingHours: dashboard.pendingHours,
    pendingCount: dashboard.pendingCount,
    records: dashboard.records,
  };
}

export function buildPublicVolunteerHoursPayload(params: {
  volunteer: VolunteerProfile;
  attendance: AttendanceRecord[];
  eventsById?: Map<string, NssEvent>;
  rules?: ServiceHoursRulesConfig;
  adjustmentHoursOverride?: number;
}): Omit<PublicVolunteerHoursLedger, 'updatedAt'> {
  const { volunteer } = params;
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : DEFAULT_SERVICE_HOURS_RULES;
  const matched = matchAttendanceForVolunteer(volunteer, params.attendance);

  // Fallback for legacy volunteer profiles carrying verifiedHourRecords without AttendanceRecord documents
  const effectiveAttendance: AttendanceRecord[] =
    matched.length > 0
      ? matched
      : (volunteer.verifiedHourRecords || [])
          .filter((r) => r && r.status !== 'Adjustment')
          .map((r, idx) => ({
            id: `legacy_${idx}_${volunteer.volunteerId}`,
            eventId: r.eventId || `legacy_evt_${idx}`,
            eventTitle: r.eventTitle,
            eventCategory: r.eventCategory || 'General NSS Service',
            eventDate: r.eventDate,
            uid: volunteer.uid || volunteer.volunteerId,
            volunteerId: volunteer.volunteerId,
            volunteerName: volunteer.fullName,
            status: r.status as 'Present' | 'Absent' | 'Excused',
            hoursCredited: Number(r.hoursCredited || 0),
            verificationStatus: r.verificationStatus || 'Approved',
            markedBy: 'nss_unit',
          }));

  const dashboard = computeVolunteerHoursDashboard({
    volunteer,
    attendance: effectiveAttendance,
    eventsById: params.eventsById,
    adjustmentHours: params.adjustmentHoursOverride,
    rules,
  });

  const records: PublicVolunteerHoursRecord[] = dashboard.allNormalizedRecords
    .slice(0, MAX_LEDGER_RECORDS)
    .map((rec) => ({
      ...(rec.eventId ? { eventId: String(rec.eventId).slice(0, 128) } : {}),
      eventTitle: String(rec.eventTitle || 'NSS Activity').slice(0, 180),
      eventCategory: String(rec.resolvedCategory || 'General NSS Service').slice(0, 80),
      eventDate: String(rec.eventDate || '').slice(0, 30),
      status: rec.status,
      hoursCredited: Math.min(1000, Math.max(0, Math.round(Number(rec.hoursCredited || 0) * 100) / 100)),
      verificationStatus: rec.resolvedVerificationStatus,
    }));

  const lastUpdatedIso =
    dashboard.lastUpdatedIso ||
    extractTimestampIso(volunteer.updatedAt) ||
    extractTimestampIso(volunteer.joinedDate) ||
    new Date().toISOString().slice(0, 10);

  return {
    volunteerId: normalizeVolunteerIdInput(volunteer.volunteerId),
    fullName: String(volunteer.fullName || 'NSS Volunteer').trim().slice(0, 120),
    department: String(volunteer.department || 'GEC Godda').trim().slice(0, 120),
    batch: String(volunteer.batch || '').trim().slice(0, 30) || '—',
    semester: String(volunteer.semester || '').trim().slice(0, 30) || '—',
    membershipStatus: volunteer.membershipStatus || 'Active',
    attendanceHours: dashboard.attendanceHours,
    adjustmentHours: dashboard.adjustmentHours,
    totalHours: dashboard.totalHours,
    pendingHours: dashboard.pendingHours,
    pendingCount: dashboard.pendingCount,
    rejectedCount: dashboard.rejectedCount,
    eventsAttendedCount: dashboard.eventsAttended,
    lastUpdatedIso: String(lastUpdatedIso).slice(0, 40),
    records,
  };
}

export function convertPublicLedgerToDashboard(
  ledger: PublicVolunteerHoursLedger,
  rules: ServiceHoursRulesConfig = DEFAULT_SERVICE_HOURS_RULES,
  filters?: Partial<ServiceHourFilterState>
): VolunteerHoursDashboardSummary {
  const syntheticAttendance: AttendanceRecord[] = (ledger.records || [])
    .filter((rec) => rec && rec.status !== 'Adjustment')
    .map((rec, idx) => ({
      id: `pub_${idx}_${rec.eventId || rec.eventDate || idx}`,
      eventId: rec.eventId || `evt_${idx}`,
      eventTitle: rec.eventTitle,
      eventCategory: rec.eventCategory || 'General NSS Service',
      eventDate: rec.eventDate,
      uid: ledger.volunteerId,
      volunteerId: ledger.volunteerId,
      volunteerName: ledger.fullName,
      status: rec.status as 'Present' | 'Absent' | 'Excused',
      hoursCredited: Number(rec.hoursCredited || 0),
      verificationStatus: rec.verificationStatus || 'Approved',
      markedBy: 'nss_unit',
    }));

  const dashboard = computeVolunteerHoursDashboard({
    volunteer: {
      uid: ledger.volunteerId,
      volunteerId: ledger.volunteerId,
      adjustmentHours: ledger.adjustmentHours,
      updatedAt: ledger.lastUpdatedIso,
    },
    attendance: syntheticAttendance,
    adjustmentHours: ledger.adjustmentHours,
    rules,
    filters,
  });

  // Preserve exact pre-aggregated totals when no records were truncated
  if (syntheticAttendance.length === 0 && ledger.attendanceHours > 0) {
    return {
      ...dashboard,
      attendanceHours: ledger.attendanceHours,
      adjustmentHours: ledger.adjustmentHours,
      totalHours: ledger.totalHours,
      pendingHours: ledger.pendingHours,
      pendingCount: ledger.pendingCount,
      rejectedCount: ledger.rejectedCount,
      eventsAttended: ledger.eventsAttendedCount,
      lastUpdatedIso: ledger.lastUpdatedIso || dashboard.lastUpdatedIso,
    };
  }

  return {
    ...dashboard,
    lastUpdatedIso: ledger.lastUpdatedIso || dashboard.lastUpdatedIso,
  };
}

export interface ConfiguredMilestoneStatus extends ServiceHourMilestone {
  percent: number;
  remainingHours: number;
  completed: boolean;
}

export interface ConfiguredTargetProgress {
  configured: boolean;
  totalHours: number;
  targetHours: number | null;
  targetLabel: string;
  targetLabelHi: string;
  percent: number | null;
  remainingHours: number | null;
  completed: boolean;
  milestonesStatus: ConfiguredMilestoneStatus[];
}

export function computeConfiguredTargetProgress(
  totalApprovedHours: number,
  rules: ServiceHoursRulesConfig = DEFAULT_SERVICE_HOURS_RULES
): ConfiguredTargetProgress {
  const safeHours = Number.isFinite(totalApprovedHours) ? Math.max(0, Math.round(totalApprovedHours * 100) / 100) : 0;
  const normalized = normalizeServiceHoursRules(rules);
  const hasPrimaryTarget = normalized.officialTargetHours !== null && normalized.officialTargetHours > 0;
  const milestonesStatus: ConfiguredMilestoneStatus[] = normalized.milestones.map((m) => ({
    ...m,
    percent: Math.min(100, Math.round((safeHours / m.targetHours) * 100)),
    remainingHours: Math.max(0, Math.round((m.targetHours - safeHours) * 100) / 100),
    completed: safeHours >= m.targetHours,
  }));

  if (!hasPrimaryTarget && milestonesStatus.length === 0) {
    return {
      configured: false,
      totalHours: safeHours,
      targetHours: null,
      targetLabel: '',
      targetLabelHi: '',
      percent: null,
      remainingHours: null,
      completed: false,
      milestonesStatus: [],
    };
  }

  const targetHours = normalized.officialTargetHours;
  return {
    configured: true,
    totalHours: safeHours,
    targetHours,
    targetLabel: normalized.officialTargetLabel || 'Configured NSS Service Target',
    targetLabelHi: normalized.officialTargetLabelHi || 'निर्धारित NSS सेवा लक्ष्य',
    percent: targetHours ? Math.min(100, Math.round((safeHours / targetHours) * 100)) : null,
    remainingHours: targetHours ? Math.max(0, Math.round((targetHours - safeHours) * 100) / 100) : null,
    completed: targetHours ? safeHours >= targetHours : false,
    milestonesStatus,
  };
}

export function buildDeterministicHoursNotificationId(params: {
  recipientUid: string;
  entityId: string;
  action: HourAuditAction;
  stateSignature: string;
}): string {
  const clean = (val: string) =>
    val
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 32);
  const raw = `hrs_${clean(params.recipientUid)}_${clean(params.entityId)}_${clean(params.action)}_${clean(params.stateSignature)}`;
  return raw.slice(0, 120);
}

export function buildHoursNotificationPayload(params: {
  action: HourAuditAction;
  eventTitle?: string;
  hours?: number;
  reason?: string;
}): {
  title: string;
  titleHi: string;
  message: string;
  messageHi: string;
} {
  const evt = params.eventTitle || 'NSS Service Activity';
  const hrs = Number.isFinite(Number(params.hours)) ? Number(params.hours) : 0;
  const reasonPart = params.reason ? ` Reason: ${params.reason}` : '';
  const reasonPartHi = params.reason ? ` कारण: ${params.reason}` : '';

  switch (params.action) {
    case 'ATTENDANCE_RECORDED':
      return {
        title: 'Attendance Recorded (Pending Verification)',
        titleHi: 'उपस्थिति दर्ज की गई (सत्यापन लंबित)',
        message: `Your attendance for "${evt}" (${hrs} hrs) has been recorded and is awaiting officer verification.`,
        messageHi: `"${evt}" के लिए आपकी उपस्थिति (${hrs} घंटे) दर्ज की गई है और अधिकारी के सत्यापन की प्रतीक्षा में है।`,
      };
    case 'HOURS_APPROVED':
      return {
        title: 'Service Hours Approved',
        titleHi: 'सेवा घंटे स्वीकृत',
        message: `${hrs} service hours for "${evt}" have been verified and added to your approved NSS total.`,
        messageHi: `"${evt}" के लिए ${hrs} सेवा घंटे सत्यापित होकर आपके स्वीकृत कुल योग में जोड़ दिए गए हैं।`,
      };
    case 'HOURS_REJECTED':
      return {
        title: 'Service Hours Request Rejected',
        titleHi: 'सेवा घंटे अस्वीकृत',
        message: `Your hours entry for "${evt}" was not approved.${reasonPart}`,
        messageHi: `"${evt}" के लिए आपकी घंटे प्रविष्टि स्वीकृत नहीं हुई।${reasonPartHi}`,
      };
    case 'HOURS_CORRECTED':
      return {
        title: 'Service Hours Record Corrected',
        titleHi: 'सेवा घंटे रिकॉर्ड संशोधित',
        message: `An authorised officer updated your hours for "${evt}" to ${hrs} hrs.${reasonPart}`,
        messageHi: `एक अधिकृत अधिकारी ने "${evt}" के लिए आपके घंटे ${hrs} घंटे किए।${reasonPartHi}`,
      };
    case 'ADJUSTMENT_UPDATED':
      return {
        title: 'Prior / Special Camp Hours Updated',
        titleHi: 'पूर्व / विशेष शिविर घंटे अपडेट',
        message: `Your NSS adjustment hours balance was updated to ${hrs} hrs.${reasonPart}`,
        messageHi: `आपका समायोजन घंटे बैलेंस ${hrs} घंटे अपडेट किया गया।${reasonPartHi}`,
      };
    default:
      return {
        title: 'Service Hours Updated',
        titleHi: 'सेवा घंटे अपडेट',
        message: `Your NSS service hours ledger was updated.${reasonPart}`,
        messageHi: `आपका NSS सेवा घंटे रिकॉर्ड अपडेट किया गया।${reasonPartHi}`,
      };
  }
}

export function buildAuditLogDraft(params: {
  targetUid: string;
  volunteerDocId?: string;
  volunteerId?: string;
  volunteerName: string;
  eventId?: string;
  eventTitle?: string;
  action: HourAuditAction;
  previousStatus?: string;
  newStatus?: string;
  previousHours?: number;
  newHours: number;
  reason: string;
  performedByUid: string;
  performedByEmail: string;
  performedByRole: UserRole;
}): Omit<HourAuditLog, 'id' | 'createdAt'> {
  return {
    targetUid: String(params.targetUid || '').trim().slice(0, 128),
    ...(params.volunteerDocId ? { volunteerDocId: String(params.volunteerDocId).slice(0, 128) } : {}),
    ...(params.volunteerId ? { volunteerId: String(params.volunteerId).slice(0, 60) } : {}),
    volunteerName: String(params.volunteerName || 'NSS Volunteer').trim().slice(0, 140),
    ...(params.eventId ? { eventId: String(params.eventId).slice(0, 128) } : {}),
    ...(params.eventTitle ? { eventTitle: String(params.eventTitle).slice(0, 200) } : {}),
    action: params.action,
    ...(params.previousStatus ? { previousStatus: String(params.previousStatus).slice(0, 40) } : {}),
    ...(params.newStatus ? { newStatus: String(params.newStatus).slice(0, 40) } : {}),
    ...(params.previousHours !== undefined ? { previousHours: Number(params.previousHours) } : {}),
    newHours: Math.max(0, Number(params.newHours || 0)),
    reason: String(params.reason || 'Administrative update').trim().slice(0, 400),
    performedByUid: String(params.performedByUid || '').trim().slice(0, 128),
    performedByEmail: String(params.performedByEmail || '').trim().slice(0, 180),
    performedByRole: params.performedByRole,
  };
}

export function buildApprovedHoursCsv(
  attendance: AttendanceRecord[],
  volunteersByUid: Map<string, VolunteerProfile>,
  rules: ServiceHoursRulesConfig = DEFAULT_SERVICE_HOURS_RULES
): string {
  const headers = [
    'Volunteer ID',
    'Volunteer Name',
    'Department',
    'Batch',
    'Event Title',
    'Category',
    'Event Date',
    'Attendance Status',
    'Verification Status',
    'Approved Hours',
    'Verified By',
    'Audit / Note',
  ];

  const approvedRows = attendance
    .filter(
      (rec) =>
        resolveAttendanceVerificationStatus(rec) === 'Approved' && isRecordEligibleForHours(rec, rules)
    )
    .sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || '')))
    .map((rec) => {
      const vol = volunteersByUid.get(rec.uid);
      return [
        vol?.volunteerId || rec.volunteerId || '',
        rec.volunteerName || vol?.fullName || '',
        vol?.department || '',
        vol?.batch || '',
        rec.eventTitle,
        rec.eventCategory || 'General NSS Service',
        rec.eventDate,
        rec.status,
        'Approved',
        rec.hoursCredited,
        rec.verifiedByName || rec.markedBy || '',
        rec.lastCorrectionReason || rec.verificationNote || '',
      ];
    });

  return `\uFEFF${buildCsvContent(headers, approvedRows)}`;
}

function escapeXmlAndNeutralizeFormula(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return neutralized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildApprovedHoursExcelXml(
  attendance: AttendanceRecord[],
  volunteersByUid: Map<string, VolunteerProfile>,
  rules: ServiceHoursRulesConfig = DEFAULT_SERVICE_HOURS_RULES
): string {
  const headers = [
    'Volunteer ID',
    'Volunteer Name',
    'Department',
    'Batch',
    'Event Title',
    'Category',
    'Event Date',
    'Attendance Status',
    'Verification Status',
    'Approved Hours',
    'Verified By',
    'Audit / Note',
  ];

  const approvedRows = attendance
    .filter(
      (rec) =>
        resolveAttendanceVerificationStatus(rec) === 'Approved' && isRecordEligibleForHours(rec, rules)
    )
    .sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || '')));

  const headerXml = `<Row>${headers
    .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXmlAndNeutralizeFormula(h)}</Data></Cell>`)
    .join('')}</Row>`;

  const bodyXml = approvedRows
    .map((rec) => {
      const vol = volunteersByUid.get(rec.uid);
      const cells = [
        { type: 'String', val: vol?.volunteerId || rec.volunteerId || '' },
        { type: 'String', val: rec.volunteerName || vol?.fullName || '' },
        { type: 'String', val: vol?.department || '' },
        { type: 'String', val: vol?.batch || '' },
        { type: 'String', val: rec.eventTitle },
        { type: 'String', val: rec.eventCategory || 'General NSS Service' },
        { type: 'String', val: rec.eventDate },
        { type: 'String', val: rec.status },
        { type: 'String', val: 'Approved' },
        { type: 'Number', val: Number(rec.hoursCredited || 0) },
        { type: 'String', val: rec.verifiedByName || rec.markedBy || '' },
        { type: 'String', val: rec.lastCorrectionReason || rec.verificationNote || '' },
      ];
      return `<Row>${cells
        .map((c) =>
          c.type === 'Number'
            ? `<Cell><Data ss:Type="Number">${Number.isFinite(Number(c.val)) ? Number(c.val) : 0}</Data></Cell>`
            : `<Cell><Data ss:Type="String">${escapeXmlAndNeutralizeFormula(c.val)}</Data></Cell>`
        )
        .join('')}</Row>`;
    })
    .join('');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    '<Styles><Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#14213D" ss:Pattern="Solid"/></Style></Styles>',
    '<Worksheet ss:Name="Approved NSS Hours">',
    `<Table>${headerXml}${bodyXml}</Table>`,
    '</Worksheet>',
    '</Workbook>',
  ].join('');
}
