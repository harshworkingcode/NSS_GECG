import type { UserRole } from '../types/nss.js';

export type RateLimitAction =
  | 'blood_donor'
  | 'contact'
  | 'verify_certificate'
  | 'admin_login'
  | 'admin_password_reset'
  | 'merchandise_order'
  | 'track_order'
  | 'hours_action'
  | 'lookup_hours';

export interface RateLimitPolicy {
  maxRequests: number;
  windowMs: number;
}

export const RATE_LIMIT_POLICIES: Record<RateLimitAction, RateLimitPolicy> = {
  blood_donor: { maxRequests: 5, windowMs: 15 * 60 * 1000 },
  contact: { maxRequests: 5, windowMs: 15 * 60 * 1000 },
  verify_certificate: { maxRequests: 25, windowMs: 5 * 60 * 1000 },
  admin_login: { maxRequests: 12, windowMs: 15 * 60 * 1000 },
  admin_password_reset: { maxRequests: 5, windowMs: 15 * 60 * 1000 },
  merchandise_order: { maxRequests: 10, windowMs: 15 * 60 * 1000 },
  track_order: { maxRequests: 25, windowMs: 5 * 60 * 1000 },
  hours_action: { maxRequests: 40, windowMs: 15 * 60 * 1000 },
  lookup_hours: { maxRequests: 25, windowMs: 5 * 60 * 1000 },
};

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private buckets = new Map<string, number[]>();

  checkAndRecord(
    key: string,
    maxRequests: number,
    windowMs: number,
    nowMs = Date.now()
  ): RateLimitDecision {
    const cutoff = nowMs - windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);

    if (active.length >= maxRequests) {
      this.buckets.set(key, active);
      const oldestActive = active[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestActive + windowMs - nowMs) / 1000));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    active.push(nowMs);
    this.buckets.set(key, active);

    // Opportunistic cleanup to keep bucket map bounded
    if (this.buckets.size > 5000) {
      for (const [bucketKey, timestamps] of this.buckets.entries()) {
        if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
          this.buckets.delete(bucketKey);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}

export interface SpamEvaluationInput {
  honeypot?: string;
  formLoadedAt?: number;
  nowMs?: number;
  minDwellMs?: number;
}

export function evaluateSpamSubmission(input: SpamEvaluationInput): {
  ok: boolean;
  reason?: string;
} {
  if (typeof input.honeypot === 'string' && input.honeypot.trim().length > 0) {
    return {
      ok: false,
      reason: 'Automated submission blocked.',
    };
  }

  const minDwell = input.minDwellMs ?? 1500;
  const now = input.nowMs ?? Date.now();
  if (typeof input.formLoadedAt === 'number' && Number.isFinite(input.formLoadedAt)) {
    const elapsed = now - input.formLoadedAt;
    if (elapsed >= 0 && elapsed < minDwell) {
      return {
        ok: false,
        reason: 'Please take a moment to review the form before submitting.',
      };
    }
  }

  return { ok: true };
}

export function canExportSensitiveData(role: UserRole | null | undefined): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function parsePolicyParagraphs(rawText: string | undefined | null): string[] {
  if (!rawText || typeof rawText !== 'string') return [];
  return rawText
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

const MOBILE_CHECK_PATTERN = /^[0-9+\-\s()]{10,20}$/;

function isSafeHttpOrRelativeUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateVolunteerProfileUpdate(input: {
  mobile: string;
  address: string;
  semester: string;
  photoUrl: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const mobile = input.mobile.trim();
  const digits = mobile.replace(/\D/g, '');
  if (!MOBILE_CHECK_PATTERN.test(mobile) || digits.length < 10) {
    errors.mobile = 'Enter a valid 10-digit mobile number.';
  }
  if (input.semester.trim().length < 1 || input.semester.trim().length > 30) {
    errors.semester = 'Semester must be between 1 and 30 characters.';
  }
  if (input.address.trim().length < 5 || input.address.trim().length > 400) {
    errors.address = 'Address must be between 5 and 400 characters.';
  }
  if (input.photoUrl.trim().length > 500 || !isSafeHttpOrRelativeUrl(input.photoUrl)) {
    errors.photoUrl = 'Profile photo URL must start with http:// or https:// (max 500 chars).';
  }
  return errors;
}

export function sanitizeStorageFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.');
  return cleaned.slice(0, 100) || 'upload';
}
