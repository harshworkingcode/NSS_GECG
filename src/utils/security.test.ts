import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SlidingWindowRateLimiter,
  RATE_LIMIT_POLICIES,
  evaluateSpamSubmission,
  canExportSensitiveData,
  parsePolicyParagraphs,
  validateVolunteerProfileUpdate,
  sanitizeStorageFileName,
} from './security.ts';

describe('SlidingWindowRateLimiter', () => {
  it('allows up to maxRequests inside window and blocks the next with Retry-After', () => {
    const limiter = new SlidingWindowRateLimiter();
    const policy = RATE_LIMIT_POLICIES.blood_donor; // max 5 per 15m
    const base = 1_700_000_000_000;

    for (let i = 0; i < policy.maxRequests; i += 1) {
      const res = limiter.checkAndRecord('127.0.0.1:blood_donor', policy.maxRequests, policy.windowMs, base + i * 100);
      assert.equal(res.allowed, true);
      assert.equal(res.remaining, policy.maxRequests - (i + 1));
    }

    const blocked = limiter.checkAndRecord('127.0.0.1:blood_donor', policy.maxRequests, policy.windowMs, base + 1000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.retryAfterSeconds >= 1);

    // After the window expires, requests are allowed again
    const afterWindow = limiter.checkAndRecord(
      '127.0.0.1:blood_donor',
      policy.maxRequests,
      policy.windowMs,
      base + policy.windowMs + 100
    );
    assert.equal(afterWindow.allowed, true);
  });

  it('enforces admin_login and admin_password_reset rate limit thresholds', () => {
    const limiter = new SlidingWindowRateLimiter();
    const base = 1_700_000_500_000;

    const resetPolicy = RATE_LIMIT_POLICIES.admin_password_reset;
    assert.equal(resetPolicy.maxRequests, 5);
    for (let i = 0; i < resetPolicy.maxRequests; i += 1) {
      const res = limiter.checkAndRecord(
        '10.0.0.2:admin_password_reset',
        resetPolicy.maxRequests,
        resetPolicy.windowMs,
        base + i * 250
      );
      assert.equal(res.allowed, true);
    }
    const blockedReset = limiter.checkAndRecord(
      '10.0.0.2:admin_password_reset',
      resetPolicy.maxRequests,
      resetPolicy.windowMs,
      base + 2000
    );
    assert.equal(blockedReset.allowed, false);

    const loginPolicy = RATE_LIMIT_POLICIES.admin_login;
    assert.ok(loginPolicy.maxRequests >= 5 && loginPolicy.maxRequests <= 20);

    const hoursActionPolicy = RATE_LIMIT_POLICIES.hours_action;
    assert.equal(hoursActionPolicy.maxRequests, 40);
    assert.equal(hoursActionPolicy.windowMs, 15 * 60 * 1000);

    const lookupHoursPolicy = RATE_LIMIT_POLICIES.lookup_hours;
    assert.equal(lookupHoursPolicy.maxRequests, 25);
    assert.equal(lookupHoursPolicy.windowMs, 5 * 60 * 1000);
  });
});

describe('evaluateSpamSubmission', () => {
  it('blocks submissions with filled honeypot field', () => {
    const res = evaluateSpamSubmission({
      honeypot: 'http://spam.example.com',
      formLoadedAt: 1000,
      nowMs: 10_000,
    });
    assert.equal(res.ok, false);
  });

  it('blocks impossibly fast submissions (<1500ms dwell)', () => {
    const res = evaluateSpamSubmission({
      honeypot: '',
      formLoadedAt: 10_000,
      nowMs: 10_500,
    });
    assert.equal(res.ok, false);
  });

  it('allows normal human-paced submissions with empty honeypot', () => {
    const res = evaluateSpamSubmission({
      honeypot: '',
      formLoadedAt: 10_000,
      nowMs: 13_000,
    });
    assert.equal(res.ok, true);
  });
});

describe('Role-based export permissions & profile/storage helpers', () => {
  it('allows sensitive PII CSV export only for super_admin and admin', () => {
    assert.equal(canExportSensitiveData('super_admin'), true);
    assert.equal(canExportSensitiveData('admin'), true);
    assert.equal(canExportSensitiveData('programme_officer'), false);
    assert.equal(canExportSensitiveData('volunteer'), false);
    assert.equal(canExportSensitiveData(null), false);
  });

  it('parses editable legal policy paragraphs safely', () => {
    const paragraphs = parsePolicyParagraphs('First paragraph.\r\n\r\nSecond paragraph.\n\n\nThird.');
    assert.deepEqual(paragraphs, ['First paragraph.', 'Second paragraph.', 'Third.']);
  });

  it('validates volunteer portal profile edits strictly', () => {
    const bad = validateVolunteerProfileUpdate({
      mobile: '123',
      semester: '',
      address: 'abc',
      photoUrl: 'javascript:alert(1)',
    });
    assert.ok(bad.mobile);
    assert.ok(bad.semester);
    assert.ok(bad.address);
    assert.ok(bad.photoUrl);

    const good = validateVolunteerProfileUpdate({
      mobile: '+91 9876543210',
      semester: '4th Semester',
      address: 'Hostel Block B, GEC Godda',
      photoUrl: 'https://example.com/photo.jpg',
    });
    assert.deepEqual(good, {});
  });

  it('sanitizes storage filenames against traversal and unsafe characters', () => {
    assert.equal(sanitizeStorageFileName('../../my photo (1).png'), '._._my_photo__1_.png');
  });
});
