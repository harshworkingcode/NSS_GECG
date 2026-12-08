import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApprovedHoursCsv,
  buildApprovedHoursExcelXml,
  buildAuditLogDraft,
  buildDeterministicHoursNotificationId,
  buildHoursNotificationPayload,
  buildPublicVolunteerHoursPayload,
  canManageServiceHours,
  canModifyServiceHoursRules,
  computeConfiguredTargetProgress,
  computeVolunteerHoursDashboard,
  convertPublicLedgerToDashboard,
  DEFAULT_SERVICE_HOURS_RULES,
  matchAttendanceForVolunteer,
  normalizeServiceHoursRules,
  resolveAttendanceVerificationStatus,
  validateServiceHourEntry,
} from './hours.ts';
import { isValidVolunteerLookupId, normalizeVolunteerIdInput } from './validation.ts';
import type { AttendanceRecord, NssEvent, VolunteerProfile } from '../types/nss.ts';

const SAMPLE_VOLUNTEER: VolunteerProfile = {
  id: 'vol_001',
  uid: 'uid_abc',
  volunteerId: 'NSS-GECG-2026-001',
  fullName: 'Aarav Kumar',
  studentRegNo: '2310411001',
  rollNo: '23ME01',
  department: 'Mechanical and Mechatronics Engineering (Additive Manufacturing)',
  batch: '2023-27',
  semester: '5th',
  photoUrl: '',
  email: 'aarav@example.edu.in',
  mobile: '9876543210',
  address: 'Hostel 2, GEC Godda',
  areasOfInterest: ['Rural Literacy'],
  membershipStatus: 'Active',
  joinedDate: '2025-08-15',
  adjustmentHours: 10,
};

const SAMPLE_ATTENDANCE: AttendanceRecord[] = [
  {
    id: 'evt_1_uid_abc',
    eventId: 'evt_1',
    eventTitle: 'Mega Plantation Drive',
    eventCategory: 'Tree Plantation & Environment',
    eventDate: '2026-02-12',
    uid: 'uid_abc',
    volunteerId: 'NSS-GECG-2026-001',
    volunteerName: 'Aarav Kumar',
    status: 'Present',
    hoursCredited: 6,
    verificationStatus: 'Approved',
    markedBy: 'admin_1',
  },
  {
    id: 'evt_2_uid_abc',
    eventId: 'evt_2',
    eventTitle: 'Blood Donation Camp',
    eventCategory: 'Blood Donation & Health',
    eventDate: '2026-03-05',
    uid: 'NSS-GECG-2026-001', // fallback by volunteerId
    volunteerId: 'NSS-GECG-2026-001',
    volunteerName: 'Aarav Kumar',
    status: 'Present',
    hoursCredited: 5,
    verificationStatus: 'Pending',
    markedBy: 'po_1',
  },
  {
    id: 'evt_3_uid_abc',
    eventId: 'evt_3',
    eventTitle: 'Cleanliness Awareness',
    eventCategory: 'Swachh Bharat / Cleanliness',
    eventDate: '2026-01-20',
    uid: 'uid_abc',
    volunteerId: 'NSS-GECG-2026-001',
    volunteerName: 'Aarav Kumar',
    status: 'Absent',
    hoursCredited: 4, // Absent must contribute 0 approved hours
    verificationStatus: 'Approved',
    markedBy: 'admin_1',
  },
  {
    id: 'evt_4_uid_abc',
    eventId: 'evt_4',
    eventTitle: 'Unverified Walk-in Entry',
    eventDate: '2025-11-11',
    uid: 'uid_abc',
    volunteerId: 'NSS-GECG-2026-001',
    volunteerName: 'Aarav Kumar',
    status: 'Present',
    hoursCredited: 4,
    verificationStatus: 'Rejected',
    verificationNote: 'Duplicate log',
    markedBy: 'admin_1',
  },
  {
    id: 'evt_1_other',
    eventId: 'evt_1',
    eventTitle: 'Mega Plantation Drive',
    eventDate: '2026-02-12',
    uid: 'uid_other',
    volunteerId: 'NSS-GECG-2026-099',
    volunteerName: 'Other Student',
    status: 'Present',
    hoursCredited: 12,
    verificationStatus: 'Approved',
    markedBy: 'admin_1',
  },
];

describe('RBAC helpers for Service Hours', () => {
  it('allows super_admin, admin, and programme_officer to manage hours, but only super_admin to edit unit rules', () => {
    assert.equal(canManageServiceHours('super_admin'), true);
    assert.equal(canManageServiceHours('admin'), true);
    assert.equal(canManageServiceHours('programme_officer'), true);
    assert.equal(canManageServiceHours('volunteer'), false);
    assert.equal(canManageServiceHours(null), false);

    assert.equal(canModifyServiceHoursRules('super_admin'), true);
    assert.equal(canModifyServiceHoursRules('admin'), false);
    assert.equal(canModifyServiceHoursRules('programme_officer'), false);
    assert.equal(canModifyServiceHoursRules('volunteer'), false);
  });
});

describe('validateServiceHourEntry & normalization rules', () => {
  it('enforces max cap, non-negative bounds, integer-only mode, and mandatory audit reason', () => {
    const sampleEvent: Pick<NssEvent, 'allocatedHours' | 'maxHours'> = {
      allocatedHours: 4,
      maxHours: 8,
    };

    const neg = validateServiceHourEntry({
      status: 'Present',
      hoursCredited: -2,
      rules: DEFAULT_SERVICE_HOURS_RULES,
      event: sampleEvent,
    });
    assert.equal(neg.valid, false);

    const overEventCap = validateServiceHourEntry({
      status: 'Present',
      hoursCredited: 10,
      rules: DEFAULT_SERVICE_HOURS_RULES,
      event: sampleEvent,
    });
    assert.equal(overEventCap.valid, false);
    assert.equal(overEventCap.effectiveMaxHours, 8);

    const missingReason = validateServiceHourEntry({
      status: 'Present',
      hoursCredited: 4,
      requiresReason: true,
      reason: 'ok',
    });
    assert.equal(missingReason.valid, false);

    const integerOnlyRules = normalizeServiceHoursRules({ allowPartialHours: false });
    const fractional = validateServiceHourEntry({
      status: 'Present',
      hoursCredited: 2.5,
      rules: integerOnlyRules,
    });
    assert.equal(fractional.valid, false);

    const ineligibleZero = validateServiceHourEntry({
      status: 'Absent',
      hoursCredited: 6,
      rules: DEFAULT_SERVICE_HOURS_RULES,
    });
    assert.equal(ineligibleZero.valid, true);
    assert.equal(ineligibleZero.normalizedHours, 0);

    const ok = validateServiceHourEntry({
      status: 'Present',
      hoursCredited: 6.5,
      rules: DEFAULT_SERVICE_HOURS_RULES,
      event: sampleEvent,
      requiresReason: true,
      reason: 'Verified sign-in sheet at plantation site',
    });
    assert.equal(ok.valid, true);
    assert.equal(ok.normalizedHours, 6.5);
  });
});

describe('matchAttendanceForVolunteer & computeVolunteerHoursDashboard', () => {
  it('deduplicates duplicate (eventId, uid) records and strictly excludes Pending & Rejected from Approved totals', () => {
    const duplicatedList: AttendanceRecord[] = [
      ...SAMPLE_ATTENDANCE,
      {
        id: 'evt_1_dup_old',
        eventId: 'evt_1',
        eventTitle: 'Mega Plantation Drive',
        eventDate: '2026-02-12',
        uid: 'uid_abc',
        volunteerId: 'NSS-GECG-2026-001',
        volunteerName: 'Aarav Kumar',
        status: 'Present',
        hoursCredited: 99,
        verificationStatus: 'Pending',
        markedBy: 'old',
        updatedAt: '2026-02-12T08:00:00Z',
      },
    ];
    // Give canonical Approved record a newer timestamp
    duplicatedList[0] = { ...duplicatedList[0], updatedAt: '2026-02-13T10:00:00Z' };

    const matched = matchAttendanceForVolunteer(SAMPLE_VOLUNTEER, duplicatedList);
    assert.equal(matched.length, 4);

    const dashboard = computeVolunteerHoursDashboard({
      volunteer: SAMPLE_VOLUNTEER,
      attendance: duplicatedList,
      rules: DEFAULT_SERVICE_HOURS_RULES,
    });

    assert.equal(dashboard.attendanceHours, 6); // only evt_1 Approved+Present
    assert.equal(dashboard.adjustmentHours, 10);
    assert.equal(dashboard.totalHours, 16);
    assert.equal(dashboard.eventsAttended, 1); // only evt_1
    assert.equal(dashboard.pendingHours, 5); // evt_2 Pending kept strictly separate
    assert.equal(dashboard.pendingCount, 1);
    assert.equal(dashboard.rejectedCount, 1);
    assert.equal(dashboard.yearlyBreakdown[0]?.hours, 6);
    assert.equal(dashboard.yearlyBreakdown[0]?.pendingHours, 5);
  });

  it('treats legacy attendance records without verificationStatus as Approved', () => {
    assert.equal(
      resolveAttendanceVerificationStatus({ status: 'Present' }),
      'Approved'
    );
  });

  it('filters records accurately by year, category, verificationStatus, and date range', () => {
    const filtered = computeVolunteerHoursDashboard({
      volunteer: SAMPLE_VOLUNTEER,
      attendance: SAMPLE_ATTENDANCE,
      filters: {
        year: '2026',
        verificationStatus: 'Pending',
      },
    });
    assert.equal(filtered.filteredRecords.length, 1);
    assert.equal(filtered.filteredRecords[0]?.eventId, 'evt_2');

    const dateFiltered = computeVolunteerHoursDashboard({
      volunteer: SAMPLE_VOLUNTEER,
      attendance: SAMPLE_ATTENDANCE,
      filters: {
        dateFrom: '2026-02-01',
        dateTo: '2026-02-28',
      },
    });
    assert.equal(dateFiltered.filteredRecords.length, 1);
    assert.equal(dateFiltered.filteredRecords[0]?.eventId, 'evt_1');
  });
});

describe('computeConfiguredTargetProgress (Zero Fabricated Defaults)', () => {
  it('returns configured=false and null target values when Super Admin has not configured an official target', () => {
    const res = computeConfiguredTargetProgress(75, DEFAULT_SERVICE_HOURS_RULES);
    assert.equal(res.configured, false);
    assert.equal(res.targetHours, null);
    assert.equal(res.percent, null);
    assert.equal(res.milestonesStatus.length, 0);
  });

  it('calculates progress percentages accurately when explicitly configured by Super Admin', () => {
    const configuredRules = normalizeServiceHoursRules({
      officialTargetHours: 100,
      officialTargetLabel: 'Unit Annual Camp Goal',
      milestones: [{ id: 'm1', label: 'Phase 1', targetHours: 50 }],
    });
    const res = computeConfiguredTargetProgress(60, configuredRules);
    assert.equal(res.configured, true);
    assert.equal(res.targetHours, 100);
    assert.equal(res.percent, 60);
    assert.equal(res.remainingHours, 40);
    assert.equal(res.milestonesStatus[0]?.completed, true);
    assert.equal(res.milestonesStatus[0]?.percent, 100);
  });
});

describe('Deterministic notifications, Audit drafts, and Safe CSV/Excel exports', () => {
  it('generates identical deterministic notification IDs for retries and bilingual copy', () => {
    const id1 = buildDeterministicHoursNotificationId({
      recipientUid: 'uid_abc',
      entityId: 'evt_1_uid_abc',
      action: 'HOURS_APPROVED',
      stateSignature: 'Present_Approved_6',
    });
    const id2 = buildDeterministicHoursNotificationId({
      recipientUid: 'uid_abc',
      entityId: 'evt_1_uid_abc',
      action: 'HOURS_APPROVED',
      stateSignature: 'Present_Approved_6',
    });
    assert.equal(id1, id2);

    const payload = buildHoursNotificationPayload({
      action: 'HOURS_REJECTED',
      eventTitle: 'Blood Camp',
      reason: 'Missing check-in signature',
    });
    assert.match(payload.title, /Rejected/);
    assert.match(payload.messageHi, /Missing check-in signature/);
  });

  it('builds structured audit logs and exports ONLY Approved eligible rows with formula-injection neutralization', () => {
    const audit = buildAuditLogDraft({
      targetUid: 'uid_abc',
      volunteerId: 'NSS-GECG-2026-001',
      volunteerName: 'Aarav Kumar',
      action: 'HOURS_CORRECTED',
      previousHours: 4,
      newHours: 6,
      reason: 'Updated from attendance register',
      performedByUid: 'admin_1',
      performedByEmail: 'po@gecgodda.ac.in',
      performedByRole: 'programme_officer',
    });
    assert.equal(audit.action, 'HOURS_CORRECTED');
    assert.equal(audit.newHours, 6);

    const dangerousRec: AttendanceRecord = {
      id: 'att_inject',
      eventId: 'evt_x',
      eventTitle: '=HYPERLINK("http://evil")',
      eventDate: '2026-03-10',
      uid: 'uid_abc',
      volunteerId: 'NSS-GECG-2026-001',
      volunteerName: '+CMD|calc',
      status: 'Present',
      hoursCredited: 3,
      verificationStatus: 'Approved',
      markedBy: 'admin_1',
    };

    const volMap = new Map<string, VolunteerProfile>([[SAMPLE_VOLUNTEER.uid || 'uid_abc', SAMPLE_VOLUNTEER]]);
    const csv = buildApprovedHoursCsv([dangerousRec, SAMPLE_ATTENDANCE[1]], volMap);
    assert.equal(csv.includes('Blood Donation Camp'), false); // Pending excluded!
    assert.equal(csv.includes("'+CMD|calc"), true);
    assert.equal(csv.includes("'=HYPERLINK"), true);

    const xml = buildApprovedHoursExcelXml([dangerousRec, SAMPLE_ATTENDANCE[1]], volMap);
    assert.equal(xml.includes('Blood Donation Camp'), false);
    assert.equal(xml.includes('&apos;+CMD|calc'), true);
    assert.equal(xml.includes('&apos;=HYPERLINK'), true);
    assert.equal(xml.includes('<Workbook'), true);
  });
});

describe('Public Volunteer Hours Projection & Unique ID Validation (Zero PII)', () => {
  it('normalizes and validates Unique Volunteer IDs strictly', () => {
    assert.equal(normalizeVolunteerIdInput('  nss-gecg-2026-0001 '), 'NSS-GECG-2026-0001');
    assert.equal(isValidVolunteerLookupId('nss-gecg-2026-0001'), true);
    assert.equal(isValidVolunteerLookupId('NSS-GECG-2026-001'), true);
    assert.equal(isValidVolunteerLookupId('ab'), false);
    assert.equal(isValidVolunteerLookupId('NSS GECG!@#'), false);
  });

  it('builds a strictly non-PII publicVolunteerHours payload and separates Pending vs Approved', () => {
    const payload = buildPublicVolunteerHoursPayload({
      volunteer: {
        ...SAMPLE_VOLUNTEER,
        volunteerId: 'nss-gecg-2026-0001',
      },
      attendance: SAMPLE_ATTENDANCE.map((a) => ({
        ...a,
        volunteerId: a.volunteerId === 'NSS-GECG-2026-001' ? 'NSS-GECG-2026-0001' : a.volunteerId,
        uid: a.uid === 'NSS-GECG-2026-001' ? 'NSS-GECG-2026-0001' : a.uid,
      })),
      rules: DEFAULT_SERVICE_HOURS_RULES,
    });

    assert.equal(payload.volunteerId, 'NSS-GECG-2026-0001');
    assert.equal(payload.fullName, 'Aarav Kumar');
    assert.equal(payload.attendanceHours, 6);
    assert.equal(payload.adjustmentHours, 10);
    assert.equal(payload.totalHours, 16);
    assert.equal(payload.pendingHours, 5);
    assert.equal(payload.pendingCount, 1);
    assert.equal(payload.rejectedCount, 1);
    assert.equal(payload.eventsAttendedCount, 1);

    const recordJson = JSON.stringify(payload);
    assert.equal(recordJson.includes('aarav@example.edu.in'), false);
    assert.equal(recordJson.includes('9876543210'), false);
    assert.equal(recordJson.includes('Hostel 2'), false);
    assert.equal(recordJson.includes('2310411001'), false);
    assert.equal(recordJson.includes('23ME01'), false);
    assert.equal(recordJson.includes('uid_abc'), false);
  });

  it('falls back to verifiedHourRecords on legacy profiles without attendance documents and converts cleanly to dashboard', () => {
    const legacyVolunteer: VolunteerProfile = {
      ...SAMPLE_VOLUNTEER,
      volunteerId: 'NSS-GECG-2025-0007',
      adjustmentHours: 5,
      verifiedHourRecords: [
        {
          eventTitle: 'Campus Cleanliness Drive',
          eventCategory: 'Swachh Bharat / Cleanliness',
          eventDate: '2025-10-02',
          status: 'Present',
          hoursCredited: 8,
          verificationStatus: 'Approved',
        },
        {
          eventTitle: 'Winter Awareness Rally',
          eventCategory: 'Community Outreach',
          eventDate: '2025-12-10',
          status: 'Present',
          hoursCredited: 4,
          verificationStatus: 'Pending',
        },
      ],
    };

    const payload = buildPublicVolunteerHoursPayload({
      volunteer: legacyVolunteer,
      attendance: [],
    });
    assert.equal(payload.attendanceHours, 8);
    assert.equal(payload.totalHours, 13);
    assert.equal(payload.pendingHours, 4);
    assert.equal(payload.records.length, 2);

    const dashboard = convertPublicLedgerToDashboard(
      { ...payload, updatedAt: '2025-12-10' },
      DEFAULT_SERVICE_HOURS_RULES,
      { verificationStatus: 'Pending' }
    );
    assert.equal(dashboard.totalHours, 13);
    assert.equal(dashboard.pendingHours, 4);
    assert.equal(dashboard.filteredRecords.length, 1);
    assert.equal(dashboard.filteredRecords[0]?.eventTitle, 'Winter Awareness Rally');
  });
});
