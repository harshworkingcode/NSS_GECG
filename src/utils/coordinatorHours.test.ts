import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCoordinatorExportCsv,
  buildCoordinatorPublicLedger,
  parseCoordinatorHoursCsv,
  parseCsvText,
  splitBranchBatch,
  summarizeCoordinatorVolunteers,
  validateCoordinatorRowInput,
} from './coordinatorHours';

test('parseCsvText handles BOM, CRLF, quoted commas, and escaped quotes', () => {
  const csv =
    '\uFEFFVolunteer_ID,Name,Branch_Batch,Event_Name,Event_Date,Hours,Status\r\n' +
    '"NSS-GECG-2026-0001","Aarav ""Kumar""","Mechanical and Mechatronics (AM), 2024-28","Cleanliness, Drive",14/02/2026,4.5,Approved\r\n';
  const rows = parseCsvText(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][1], 'Aarav "Kumar"');
  assert.equal(rows[1][2], 'Mechanical and Mechatronics (AM), 2024-28');
  assert.equal(rows[1][3], 'Cleanliness, Drive');
});

test('parseCoordinatorHoursCsv validates required columns and parses mixed statuses & dates', () => {
  const csv = [
    'Volunteer_ID,Name,Branch_Batch,Event_Name,Event_Date,Hours,Status',
    'nss-gecg-2026-0001,Riya Kumari,Electrical and Electronics Engineering / 2024-28,Swachh Bharat Drive,14/02/2026,4,Approved',
    'NSS-GECG-2026-0001,Riya Kumari,Electrical and Electronics Engineering / 2024-28,Plantation Camp,2026-03-01,3.5,Pending',
    'NSS-GECG-2026-0002,Aman Raj,Mining Engineering · 2023-27,Safety Workshop,2026-03-05,2,Absent',
  ].join('\n');

  const parsed = parseCoordinatorHoursCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.validRows.length, 3);
  assert.equal(parsed.validRows[0].volunteerId, 'NSS-GECG-2026-0001');
  assert.equal(parsed.validRows[0].eventDate, '2026-02-14');
  assert.equal(parsed.validRows[1].hours, 3.5);
  assert.equal(parsed.validRows[2].status, 'Absent');
});

test('parseCoordinatorHoursCsv reports missing columns and invalid row errors accurately', () => {
  const missingHeaderCsv = 'Volunteer_ID,Name,Hours\nNSS-GECG-2026-0001,Test,4';
  const badHeaders = parseCoordinatorHoursCsv(missingHeaderCsv);
  assert.equal(badHeaders.validRows.length, 0);
  assert.match(badHeaders.errors[0].reason, /Missing required CSV column/);

  const badRowsCsv = [
    'Volunteer_ID,Name,Branch_Batch,Event_Name,Event_Date,Hours,Status',
    'AB,Too Short ID,EEE,Event 1,2026-01-01,4,Approved',
    'NSS-GECG-2026-0005,Valid Name,EEE,Event 2,2026-01-02,-3,Approved',
    'NSS-GECG-2026-0006,Valid Name,EEE,Event 3,2026-01-03,5,InvalidStatus',
    'NSS-GECG-2026-0007,Valid Name,Mining Engineering 2024-28,Tree Drive,2026-01-04,5,Verified',
  ].join('\n');

  const res = parseCoordinatorHoursCsv(badRowsCsv);
  assert.equal(res.errors.length, 3);
  assert.equal(res.errors[0].rowNumber, 2);
  assert.equal(res.errors[1].rowNumber, 3);
  assert.equal(res.errors[2].rowNumber, 4);
  assert.equal(res.validRows.length, 1);
  assert.equal(res.validRows[0].status, 'Approved');
});

test('buildCoordinatorPublicLedger aggregates approved, pending, absent, and branch/batch cleanly', () => {
  const entries = [
    {
      id: 'e1',
      volunteerId: 'NSS-GECG-2026-0010',
      name: 'Priya Verma',
      branchBatch: 'Mechanical and Mechatronics (AM) · 2024-28',
      eventName: 'Blood Camp',
      eventDate: '2026-01-15',
      hours: 4,
      status: 'Approved' as const,
      updatedAt: '2026-01-16T10:00:00.000Z',
    },
    {
      id: 'e2',
      volunteerId: 'NSS-GECG-2026-0010',
      name: 'Priya Verma',
      branchBatch: 'Mechanical and Mechatronics (AM) · 2024-28',
      eventName: 'Literacy Drive',
      eventDate: '2026-02-01',
      hours: 6,
      status: 'Approved' as const,
      updatedAt: '2026-02-02T10:00:00.000Z',
    },
    {
      id: 'e3',
      volunteerId: 'NSS-GECG-2026-0010',
      name: 'Priya Verma',
      branchBatch: 'Mechanical and Mechatronics (AM) · 2024-28',
      eventName: 'Yoga Day',
      eventDate: '2026-02-10',
      hours: 3,
      status: 'Pending' as const,
      updatedAt: '2026-02-11T10:00:00.000Z',
    },
    {
      id: 'e4',
      volunteerId: 'NSS-GECG-2026-0010',
      name: 'Priya Verma',
      branchBatch: 'Mechanical and Mechatronics (AM) · 2024-28',
      eventName: 'Winter Camp Brief',
      eventDate: '2026-02-15',
      hours: 2,
      status: 'Absent' as const,
      updatedAt: '2026-02-16T10:00:00.000Z',
    },
  ];

  const ledger = buildCoordinatorPublicLedger(' nss-gecg-2026-0010 ', entries);
  assert.ok(ledger);
  assert.equal(ledger.volunteerId, 'NSS-GECG-2026-0010');
  assert.equal(ledger.fullName, 'Priya Verma');
  assert.equal(ledger.department, 'Mechanical and Mechatronics (AM)');
  assert.equal(ledger.batch, '2024-28');
  assert.equal(ledger.attendanceHours, 10);
  assert.equal(ledger.totalHours, 10);
  assert.equal(ledger.pendingHours, 3);
  assert.equal(ledger.pendingCount, 1);
  assert.equal(ledger.eventsAttendedCount, 2);
  assert.equal(ledger.records.length, 4);
  assert.equal(ledger.records[0].eventTitle, 'Winter Camp Brief');
  assert.equal(ledger.records[0].hoursCredited, 0);

  const summaries = summarizeCoordinatorVolunteers(entries);
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].approvedHours, 10);
  assert.equal(summaries[0].pendingHours, 3);
  assert.equal(summaries[0].totalEntries, 4);
});

test('splitBranchBatch and CSV export formula protection work as expected', () => {
  assert.deepEqual(splitBranchBatch('Mining Engineering / 2023-27'), {
    department: 'Mining Engineering',
    batch: '2023-27',
  });
  assert.deepEqual(splitBranchBatch('EEE 2024-28'), {
    department: 'EEE',
    batch: '2024-28',
  });

  const valid = validateCoordinatorRowInput({
    volunteerId: 'nss_2026_01',
    name: 'Test Student',
    branchBatch: 'EEE',
    eventName: '=CMD()',
    eventDate: '2026-02-10',
    hours: '2.5',
    status: 'Present',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    const csv = buildCoordinatorExportCsv([
      { ...valid.value, id: '1', updatedAt: '2026-02-10T00:00:00.000Z' },
    ]);
    assert.match(csv, /'=CMD\(\)/);
  }
});
