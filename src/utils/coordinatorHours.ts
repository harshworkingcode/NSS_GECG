import type {
  HourVerificationStatus,
  PublicVolunteerHoursLedger,
  PublicVolunteerHoursRecord,
} from '../types/nss.js';
import {
  buildCsvContent,
  isValidVolunteerLookupId,
  normalizeVolunteerIdInput,
} from './validation.js';

export type CoordinatorEntryStatus = 'Approved' | 'Pending' | 'Rejected' | 'Absent' | 'Excused';

export interface CoordinatorHourEntry {
  id: string;
  volunteerId: string;
  name: string;
  branchBatch: string;
  eventName: string;
  eventDate: string;
  hours: number;
  status: CoordinatorEntryStatus;
  updatedAt: string;
}

export interface CoordinatorVolunteerSummary {
  volunteerId: string;
  name: string;
  branchBatch: string;
  approvedHours: number;
  pendingHours: number;
  totalEntries: number;
  approvedEntries: number;
  lastUpdated: string;
}

export interface CoordinatorCsvRowError {
  rowNumber: number;
  rawLine: string;
  reason: string;
}

export interface CoordinatorCsvRowInput {
  volunteerId: string;
  name: string;
  branchBatch: string;
  eventName: string;
  eventDate: string;
  hours: number;
  status: CoordinatorEntryStatus;
}

export interface CoordinatorCsvParseResult {
  validRows: CoordinatorCsvRowInput[];
  errors: CoordinatorCsvRowError[];
  totalDataRows: number;
  detectedHeaders: string[];
}

export const COORDINATOR_CSV_HEADERS = [
  'Volunteer_ID',
  'Name',
  'Branch_Batch',
  'Event_Name',
  'Event_Date',
  'Hours',
  'Status',
] as const;

export const MAX_COORDINATOR_HOURS_PER_ENTRY = 500;
export const MAX_COORDINATOR_CSV_ROWS = 5000;

const HEADER_ALIASES: Record<keyof CoordinatorCsvRowInput, string[]> = {
  volunteerId: ['volunteer_id', 'volunteerid', 'volunteer id', 'nss_id', 'nssid', 'nss id', 'id'],
  name: ['name', 'full_name', 'fullname', 'full name', 'volunteer_name', 'volunteer name'],
  branchBatch: [
    'branch_batch',
    'branchbatch',
    'branch batch',
    'branch/batch',
    'branch & batch',
    'department_batch',
    'department batch',
    'department',
    'branch',
  ],
  eventName: ['event_name', 'eventname', 'event name', 'event_title', 'event title', 'event', 'activity', 'activity_name'],
  eventDate: ['event_date', 'eventdate', 'event date', 'date'],
  hours: ['hours', 'hours_credited', 'service_hours', 'hrs', 'hour'],
  status: ['status', 'verification_status', 'attendance_status', 'state'],
};

function normalizeHeaderToken(raw: string): string {
  return String(raw || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizeEntryStatus(raw: unknown): CoordinatorEntryStatus | null {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (!s) return null;
  if (s === 'approved' || s === 'verified' || s === 'present' || s === 'completed' || s === 'done') {
    return 'Approved';
  }
  if (s === 'pending' || s === 'awaiting' || s === 'submitted' || s === 'review' || s === 'under review') {
    return 'Pending';
  }
  if (s === 'rejected' || s === 'declined' || s === 'cancelled' || s === 'invalid') {
    return 'Rejected';
  }
  if (s === 'absent') {
    return 'Absent';
  }
  if (s === 'excused') {
    return 'Excused';
  }
  return null;
}

export function normalizeCoordinatorDate(raw: unknown): string {
  const s = String(raw ?? '').trim().slice(0, 30);
  if (!s) return '';

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s;
  }

  // Handle DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000 && year <= 2100) {
      return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return s;
}

export function splitBranchBatch(rawBranchBatch: string): { department: string; batch: string } {
  const cleaned = String(rawBranchBatch || '').trim();
  if (!cleaned) {
    return { department: 'GEC Godda', batch: '—' };
  }

  // Split by explicit separators like · | / , or " - "
  const sepMatch = /^(.+?)\s*(?:·|\||\/|,|\s-\s)\s*(.+)$/.exec(cleaned);
  if (sepMatch) {
    const left = sepMatch[1].trim();
    const right = sepMatch[2].trim();
    if (left && right) {
      return {
        department: left.slice(0, 120),
        batch: right.slice(0, 30),
      };
    }
  }

  // Detect trailing year / batch span such as "ME (2024-28)" or "EEE 2024-2028"
  const trailingBatch = /^(.+?)\s*[([]?((?:19|20)\d{2}(?:\s*-\s*(?:\d{2}|\d{4}))?)[)\]]?$/.exec(cleaned);
  if (trailingBatch) {
    const dept = trailingBatch[1].trim().replace(/[-,]+$/, '').trim();
    const batch = trailingBatch[2].replace(/\s+/g, '');
    if (dept.length >= 2) {
      return {
        department: dept.slice(0, 120),
        batch: batch.slice(0, 30),
      };
    }
  }

  return {
    department: cleaned.slice(0, 120),
    batch: '—',
  };
}

/**
 * RFC-4180 compliant CSV parser supporting UTF-8 BOM, CRLF/LF/CR newlines,
 * quoted fields with commas or embedded newlines, and escaped double quotes ("").
 */
export function parseCsvText(rawText: string): string[][] {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim().length > 0));
}

export function validateCoordinatorRowInput(raw: {
  volunteerId?: unknown;
  name?: unknown;
  branchBatch?: unknown;
  eventName?: unknown;
  eventDate?: unknown;
  hours?: unknown;
  status?: unknown;
}): { ok: true; value: CoordinatorCsvRowInput } | { ok: false; error: string } {
  const volunteerId = normalizeVolunteerIdInput(String(raw.volunteerId ?? ''));
  if (!volunteerId || !isValidVolunteerLookupId(volunteerId)) {
    return {
      ok: false,
      error: 'Volunteer_ID must be 4–40 characters using letters, numbers, hyphens, or underscores.',
    };
  }

  const name = String(raw.name ?? '').trim().slice(0, 120);
  if (name.length < 2) {
    return { ok: false, error: 'Name must be at least 2 characters.' };
  }

  const branchBatch = String(raw.branchBatch ?? '').trim().slice(0, 120) || 'GEC Godda';

  const eventName = String(raw.eventName ?? '').trim().slice(0, 180);
  if (eventName.length < 2) {
    return { ok: false, error: 'Event_Name must be at least 2 characters.' };
  }

  const eventDate = normalizeCoordinatorDate(raw.eventDate) || new Date().toISOString().slice(0, 10);

  const rawHoursStr = String(raw.hours ?? '').trim();
  const parsedHours = rawHoursStr === '' ? NaN : Number(rawHoursStr);
  if (
    !Number.isFinite(parsedHours) ||
    parsedHours < 0 ||
    parsedHours > MAX_COORDINATOR_HOURS_PER_ENTRY
  ) {
    return {
      ok: false,
      error: `Hours must be a valid number between 0 and ${MAX_COORDINATOR_HOURS_PER_ENTRY}.`,
    };
  }
  const hours = Math.round(parsedHours * 100) / 100;

  const status = normalizeEntryStatus(raw.status);
  if (!status) {
    return {
      ok: false,
      error: 'Status must be Approved, Pending, Rejected, Absent, or Excused (Present also accepted).',
    };
  }

  return {
    ok: true,
    value: {
      volunteerId,
      name,
      branchBatch,
      eventName,
      eventDate,
      hours,
      status,
    },
  };
}

export function parseCoordinatorHoursCsv(rawText: string): CoordinatorCsvParseResult {
  const rows = parseCsvText(rawText);
  if (rows.length === 0) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, rawLine: '', reason: 'CSV file is empty.' }],
      totalDataRows: 0,
      detectedHeaders: [],
    };
  }

  const headerRow = rows[0].map((h) => h.trim());
  const normalizedHeaders = headerRow.map(normalizeHeaderToken);

  const colIndex = {} as Record<keyof CoordinatorCsvRowInput, number>;
  const missingColumns: Array<keyof CoordinatorCsvRowInput> = [];

  (Object.keys(HEADER_ALIASES) as Array<keyof CoordinatorCsvRowInput>).forEach((field) => {
    const idx = normalizedHeaders.findIndex((h) => HEADER_ALIASES[field].includes(h));
    if (idx === -1) {
      missingColumns.push(field);
    } else {
      colIndex[field] = idx;
    }
  });

  // Fallback: support separate Department + Batch columns if Branch_Batch was omitted
  const deptFallbackIdx = normalizedHeaders.indexOf('department');
  const batchFallbackIdx = normalizedHeaders.indexOf('batch');
  const hasSeparateDeptBatch = deptFallbackIdx !== -1 && batchFallbackIdx !== -1;
  const effectiveMissing = missingColumns.filter(
    (col) => !(col === 'branchBatch' && hasSeparateDeptBatch)
  );

  if (effectiveMissing.length > 0) {
    const labelMap: Record<keyof CoordinatorCsvRowInput, string> = {
      volunteerId: 'Volunteer_ID',
      name: 'Name',
      branchBatch: 'Branch_Batch',
      eventName: 'Event_Name',
      eventDate: 'Event_Date',
      hours: 'Hours',
      status: 'Status',
    };
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          rawLine: headerRow.join(', '),
          reason: `Missing required CSV column(s): ${effectiveMissing
            .map((k) => labelMap[k])
            .join(', ')}`,
        },
      ],
      totalDataRows: Math.max(0, rows.length - 1),
      detectedHeaders: headerRow,
    };
  }

  const dataRows = rows.slice(1);
  if (dataRows.length > MAX_COORDINATOR_CSV_ROWS) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          rawLine: '',
          reason: `CSV exceeds maximum supported limit of ${MAX_COORDINATOR_CSV_ROWS} rows per upload.`,
        },
      ],
      totalDataRows: dataRows.length,
      detectedHeaders: headerRow,
    };
  }

  const validRows: CoordinatorCsvRowInput[] = [];
  const errors: CoordinatorCsvRowError[] = [];

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const branchBatchCell =
      colIndex.branchBatch !== undefined
        ? row[colIndex.branchBatch] ?? ''
        : [row[deptFallbackIdx] ?? '', row[batchFallbackIdx] ?? '']
            .map((p) => p.trim())
            .filter(Boolean)
            .join(' · ');

    const validation = validateCoordinatorRowInput({
      volunteerId: row[colIndex.volunteerId] ?? '',
      name: row[colIndex.name] ?? '',
      branchBatch: branchBatchCell,
      eventName: row[colIndex.eventName] ?? '',
      eventDate: row[colIndex.eventDate] ?? '',
      hours: row[colIndex.hours] ?? '',
      status: row[colIndex.status] ?? 'Approved',
    });

    if (!validation.ok) {
      errors.push({
        rowNumber,
        rawLine: row.join(', ').slice(0, 200),
        reason: validation.error,
      });
    } else {
      validRows.push(validation.value);
    }
  });

  return {
    validRows,
    errors,
    totalDataRows: dataRows.length,
    detectedHeaders: headerRow,
  };
}

export function buildCoordinatorEntryDedupeKey(entry: {
  volunteerId: string;
  eventName: string;
  eventDate: string;
}): string {
  return [
    normalizeVolunteerIdInput(entry.volunteerId),
    entry.eventName.trim().toLowerCase().replace(/\s+/g, ' '),
    normalizeCoordinatorDate(entry.eventDate),
  ].join('||');
}

function mapEntryStatusToPublicRecord(status: CoordinatorEntryStatus): {
  attendanceStatus: 'Present' | 'Absent' | 'Excused';
  verificationStatus: HourVerificationStatus;
} {
  switch (status) {
    case 'Approved':
      return { attendanceStatus: 'Present', verificationStatus: 'Approved' };
    case 'Pending':
      return { attendanceStatus: 'Present', verificationStatus: 'Pending' };
    case 'Rejected':
      return { attendanceStatus: 'Present', verificationStatus: 'Rejected' };
    case 'Absent':
      return { attendanceStatus: 'Absent', verificationStatus: 'Approved' };
    case 'Excused':
      return { attendanceStatus: 'Excused', verificationStatus: 'Pending' };
  }
}

export function summarizeCoordinatorVolunteers(
  entries: CoordinatorHourEntry[]
): CoordinatorVolunteerSummary[] {
  const byVol = new Map<string, CoordinatorVolunteerSummary>();

  const sorted = [...entries].sort((a, b) =>
    String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
  );

  for (const entry of sorted) {
    const vid = normalizeVolunteerIdInput(entry.volunteerId);
    if (!vid) continue;

    const existing = byVol.get(vid);
    const hrs = Math.max(0, Math.round(Number(entry.hours || 0) * 100) / 100);
    const isApproved = entry.status === 'Approved';
    const isPending = entry.status === 'Pending' || entry.status === 'Excused';

    if (!existing) {
      byVol.set(vid, {
        volunteerId: vid,
        name: entry.name,
        branchBatch: entry.branchBatch,
        approvedHours: isApproved ? hrs : 0,
        pendingHours: isPending ? hrs : 0,
        totalEntries: 1,
        approvedEntries: isApproved ? 1 : 0,
        lastUpdated: entry.updatedAt || entry.eventDate || '',
      });
    } else {
      existing.approvedHours = Math.round((existing.approvedHours + (isApproved ? hrs : 0)) * 100) / 100;
      existing.pendingHours = Math.round((existing.pendingHours + (isPending ? hrs : 0)) * 100) / 100;
      existing.totalEntries += 1;
      if (isApproved) existing.approvedEntries += 1;
      if ((entry.updatedAt || '') > existing.lastUpdated) {
        existing.lastUpdated = entry.updatedAt;
        existing.name = entry.name;
        existing.branchBatch = entry.branchBatch;
      }
    }
  }

  return Array.from(byVol.values()).sort((a, b) => a.volunteerId.localeCompare(b.volunteerId));
}

export function buildCoordinatorPublicLedger(
  volunteerId: string,
  entries: CoordinatorHourEntry[]
): PublicVolunteerHoursLedger | null {
  const normalizedVid = normalizeVolunteerIdInput(volunteerId);
  if (!normalizedVid || !isValidVolunteerLookupId(normalizedVid)) return null;

  const matching = entries
    .filter((e) => normalizeVolunteerIdInput(e.volunteerId) === normalizedVid)
    .sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || '')));

  if (matching.length === 0) return null;

  // Use the most recently updated entry for profile name & branchBatch
  const latestProfileEntry = [...matching].sort((a, b) =>
    String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
  )[0];
  const { department, batch } = splitBranchBatch(latestProfileEntry.branchBatch);

  let attendanceHours = 0;
  let pendingHours = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let eventsAttendedCount = 0;
  let latestUpdatedIso = '';

  const records: PublicVolunteerHoursRecord[] = matching.slice(0, 100).map((entry, idx) => {
    const mapped = mapEntryStatusToPublicRecord(entry.status);
    const hrs = Math.max(0, Math.round(Number(entry.hours || 0) * 100) / 100);

    if (entry.status === 'Approved') {
      attendanceHours = Math.round((attendanceHours + hrs) * 100) / 100;
      eventsAttendedCount += 1;
    } else if (entry.status === 'Pending') {
      pendingHours = Math.round((pendingHours + hrs) * 100) / 100;
      pendingCount += 1;
    } else if (entry.status === 'Excused') {
      pendingCount += 1;
    } else if (entry.status === 'Rejected') {
      rejectedCount += 1;
    }

    if ((entry.updatedAt || '') > latestUpdatedIso) {
      latestUpdatedIso = entry.updatedAt;
    }

    return {
      eventId: entry.id || `coord_evt_${idx + 1}`,
      eventTitle: entry.eventName,
      eventCategory: 'Coordinator Ledger',
      eventDate: entry.eventDate,
      status: mapped.attendanceStatus,
      hoursCredited: entry.status === 'Absent' ? 0 : hrs,
      verificationStatus: mapped.verificationStatus,
    };
  });

  return {
    volunteerId: normalizedVid,
    fullName: latestProfileEntry.name,
    department,
    batch,
    semester: 'Coordinator Record',
    membershipStatus: 'Active',
    attendanceHours,
    adjustmentHours: 0,
    totalHours: attendanceHours,
    pendingHours,
    pendingCount,
    rejectedCount,
    eventsAttendedCount,
    lastUpdatedIso: latestUpdatedIso || new Date().toISOString(),
    records,
  };
}

export function buildCoordinatorExportCsv(entries: CoordinatorHourEntry[]): string {
  const rows = [...entries]
    .sort((a, b) => {
      const idCmp = a.volunteerId.localeCompare(b.volunteerId);
      if (idCmp !== 0) return idCmp;
      return String(b.eventDate || '').localeCompare(String(a.eventDate || ''));
    })
    .map((entry) => [
      entry.volunteerId,
      entry.name,
      entry.branchBatch,
      entry.eventName,
      entry.eventDate,
      entry.hours,
      entry.status,
    ]);

  return `\uFEFF${buildCsvContent([...COORDINATOR_CSV_HEADERS], rows)}`;
}

export function buildSampleCoordinatorCsv(): string {
  const sampleRows = [
    [
      'NSS-GECG-2026-0001',
      'Sample Volunteer',
      'Mechanical and Mechatronics (AM) · 2024-28',
      'Campus Cleanliness Drive',
      '2026-02-14',
      4,
      'Approved',
    ],
    [
      'NSS-GECG-2026-0002',
      'Sample Volunteer Two',
      'Electrical and Electronics Engineering · 2024-28',
      'Blood Donation Awareness Camp',
      '2026-02-20',
      6,
      'Pending',
    ],
  ];
  return buildCsvContent([...COORDINATOR_CSV_HEADERS], sampleRows);
}
