import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  calculateProfileCompletion,
  computeInitials,
  extractYouTubeEmbedUrl,
  formatCertificateId,
  formatVolunteerId,
  generateApplicationReference,
  isSafeUrl,
  sanitizeCsvCell,
  toPublicCertificateVerification,
  validateBloodDonor,
  validateContactForm,
  validateVolunteerApplication,
  VOLUNTEER_ID_PATTERN,
} from './validation';
import {
  canExportSensitiveData,
  evaluateSpamSubmission,
  parsePolicyParagraphs,
  sanitizeStorageFileName,
  SlidingWindowRateLimiter,
  validateVolunteerProfileUpdate,
} from './security';

test('formatVolunteerId produces institutional format NSS-GECG-YYYY-XXXX', () => {
  const id = formatVolunteerId(2026, 1);
  assert.equal(id, 'NSS-GECG-2026-0001');
  assert.equal(VOLUNTEER_ID_PATTERN.test(id), true);
  assert.equal(formatVolunteerId(2026, 42), 'NSS-GECG-2026-0042');
});

test('formatCertificateId produces deterministic ID CERT-GECG-YYYY-XXXX', () => {
  assert.equal(formatCertificateId(2026, 7), 'CERT-GECG-2026-0007');
});

test('generateApplicationReference produces valid alphanumeric reference', () => {
  const ref = generateApplicationReference(2026, 'ab12cd');
  assert.equal(ref, 'NSS-APP-2026-AB12CD');
});

test('computeInitials formats initials without exposing full name', () => {
  assert.equal(computeInitials('Aarav Kumar Sharma'), 'AS');
  assert.equal(computeInitials('Priya'), 'PR');
});

test('isSafeUrl blocks javascript and data schemes', () => {
  assert.equal(isSafeUrl('https://gecgodda.ac.in/doc.pdf'), true);
  assert.equal(isSafeUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('extractYouTubeEmbedUrl parses watch and short links securely', () => {
  assert.equal(
    extractYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
  );
  assert.equal(
    extractYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
  );
  assert.equal(extractYouTubeEmbedUrl('https://evil.example.com/watch?v=123'), null);
});

test('validateVolunteerApplication catches missing fields and accepts valid submission', () => {
  const invalidErrors = validateVolunteerApplication({
    fullName: '',
    studentRegNo: '',
    rollNo: '',
    department: '',
    semester: '',
    academicBatch: '',
    mobile: '123',
    email: 'bad-email',
    address: 'hi',
    areasOfInterest: [],
    motivation: 'short',
    consentAccepted: false,
  });
  assert.ok(invalidErrors.fullName);
  assert.ok(invalidErrors.mobile);
  assert.ok(invalidErrors.email);
  assert.ok(invalidErrors.consentAccepted);

  const validErrors = validateVolunteerApplication({
    fullName: 'Rohan Kumar',
    studentRegNo: 'REG2024001',
    rollNo: '24CSE01',
    department: 'Computer Science & Engineering',
    semester: '3rd Semester',
    academicBatch: '2024-2028',
    mobile: '9876543210',
    email: 'rohan@example.com',
    address: 'GEC Godda Campus Hostel 1, Godda, Jharkhand',
    areasOfInterest: ['Blood Donation', 'Plantation Drives'],
    motivation: 'I want to serve rural communities in Godda through structured NSS camps.',
    consentAccepted: true,
  });
  assert.deepEqual(validErrors, {});
});

test('validateBloodDonor enforces age 18-65 and medical disclaimer consent', () => {
  const underage = validateBloodDonor({
    name: 'Ankit Verma',
    age: 17,
    bloodGroup: 'O+',
    contactNumber: '9876543210',
    email: 'ankit@example.com',
    location: 'Godda',
    availability: 'Anytime',
    consentToContact: true,
    medicalDisclaimerAccepted: false,
  });
  assert.ok(underage.age);
  assert.ok(underage.medicalDisclaimerAccepted);
});

test('validateContactForm validates message length and email', () => {
  const err = validateContactForm({
    name: 'A',
    email: 'nope',
    subject: 'Hi',
    message: 'Too short',
  });
  assert.ok(err.name);
  assert.ok(err.email);
  assert.ok(err.subject);
  assert.ok(err.message);
});

test('sanitizeCsvCell prevents spreadsheet formula injection', () => {
  assert.equal(sanitizeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(sanitizeCsvCell('+1234'), '"\'+1234"');
  const csv = buildCsvContent(['Name', 'ID'], [['Ananya', 'NSS-GECG-2026-0001']]);
  assert.equal(csv, '"Name","ID"\n"Ananya","NSS-GECG-2026-0001"');
});

test('toPublicCertificateVerification strips private uid and volunteerId', () => {
  const publicRecord = toPublicCertificateVerification({
    id: 'CERT-GECG-2026-0001',
    certificateId: 'CERT-GECG-2026-0001',
    certificateType: 'Event Participation Certificate',
    uid: 'secret-firebase-uid-123',
    volunteerId: 'NSS-GECG-2026-0001',
    recipientName: 'Suman Kumari',
    eventName: 'Annual Plantation Drive',
    eventDate: '2026-08-15',
    issueDate: '2026-08-20',
    issuingOrganisation: 'NSS Unit, Government Engineering College Godda',
    bodyText: 'For active participation...',
    signatory1Name: 'Programme Officer',
    signatory1Title: 'NSS Unit GEC Godda',
    status: 'Valid',
    issuedBy: 'admin-uid',
  });
  assert.equal('uid' in publicRecord, false);
  assert.equal('volunteerId' in publicRecord, false);
  assert.equal(publicRecord.status, 'Valid');
});

test('calculateProfileCompletion returns accurate percentage', () => {
  const pct = calculateProfileCompletion({
    fullName: 'Test',
    volunteerId: 'NSS-GECG-2026-0001',
    studentRegNo: 'REG1',
    rollNo: '1',
    department: 'CSE',
    batch: '2024',
    semester: '4',
    email: 'a@b.com',
    mobile: '9999999999',
    address: 'Godda',
    photoUrl: 'https://example.com/p.jpg',
  });
  assert.equal(pct, 100);
});

test('SlidingWindowRateLimiter enforces per-key quotas and resets after window expiry', () => {
  const limiter = new SlidingWindowRateLimiter();
  const t0 = 1_700_000_000_000;
  assert.equal(limiter.checkAndRecord('ip1:register', 2, 10_000, t0).allowed, true);
  assert.equal(limiter.checkAndRecord('ip1:register', 2, 10_000, t0 + 1000).allowed, true);

  const blocked = limiter.checkAndRecord('ip1:register', 2, 10_000, t0 + 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  // Other key remains unaffected
  assert.equal(limiter.checkAndRecord('ip2:register', 2, 10_000, t0 + 2000).allowed, true);

  // Allowed again once window expires
  assert.equal(limiter.checkAndRecord('ip1:register', 2, 10_000, t0 + 10_001).allowed, true);
});

test('evaluateSpamSubmission blocks honeypot and sub-1500ms automated submits', () => {
  const botHoneypot = evaluateSpamSubmission({ honeypot: 'http://spam.example', formLoadedAt: 1000, nowMs: 5000 });
  assert.equal(botHoneypot.ok, false);

  const botFast = evaluateSpamSubmission({ honeypot: '', formLoadedAt: 10_000, nowMs: 10_400 });
  assert.equal(botFast.ok, false);

  const human = evaluateSpamSubmission({ honeypot: '', formLoadedAt: 10_000, nowMs: 12_500 });
  assert.equal(human.ok, true);
});

test('canExportSensitiveData permits only super_admin and admin roles', () => {
  assert.equal(canExportSensitiveData('super_admin'), true);
  assert.equal(canExportSensitiveData('admin'), true);
  assert.equal(canExportSensitiveData('programme_officer'), false);
  assert.equal(canExportSensitiveData('volunteer'), false);
  assert.equal(canExportSensitiveData(null), false);
});

test('parsePolicyParagraphs splits blank-line separated blocks and drops empties', () => {
  const paras = parsePolicyParagraphs('First paragraph.\r\n\r\n   \n\nSecond paragraph.');
  assert.deepEqual(paras, ['First paragraph.', 'Second paragraph.']);
});

test('validateVolunteerProfileUpdate rejects malformed phone and unsafe URLs', () => {
  const bad = validateVolunteerProfileUpdate({
    mobile: '123',
    address: 'abc',
    semester: '',
    photoUrl: 'javascript:alert(1)',
  });
  assert.ok(bad.mobile);
  assert.ok(bad.address);
  assert.ok(bad.semester);
  assert.ok(bad.photoUrl);

  const good = validateVolunteerProfileUpdate({
    mobile: '9876543210',
    address: 'GEC Godda Hostel 2, Jharkhand',
    semester: '4th Semester',
    photoUrl: 'https://gecgodda.ac.in/avatar.jpg',
  });
  assert.deepEqual(good, {});
});

test('sanitizeStorageFileName strips traversal and special characters', () => {
  assert.equal(sanitizeStorageFileName('../../secret<script>.pdf'), '.._.._secret_script_.pdf'.replace(/\.\./g, '.'));
  assert.equal(sanitizeStorageFileName('report 2026 final.pdf'), 'report_2026_final.pdf');
});
