import crypto from 'crypto';
import {
  normalizeAdminPermissionMap,
  normalizeAdminPermissionOverrides,
  type AdminPermissionMap,
  type AdminPermissionOverrides,
} from './adminPermissions.js';

export type PortalRole = 'admin' | 'superadmin';

export interface SuperadminSetupRecord {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAccountRecord {
  id: string;
  adminId: string;
  displayName: string;
  passcodeSalt: string;
  passcodeHash: string;
  disabled: boolean;
  permissionOverrides?: AdminPermissionOverrides;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
}

export interface PublicAdminAccountSummary {
  id: string;
  adminId: string;
  displayName: string;
  disabled: boolean;
  permissionOverrides: AdminPermissionOverrides;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface PortalTokenPayload {
  role: PortalRole;
  sub: string;
  iat: number;
  exp: number;
  jti: string;
  adminId?: string;
  displayName?: string;
  permissions?: AdminPermissionMap;
}

export const PORTAL_SESSION_COOKIE_NAME = 'nss_portal_session';
export const PORTAL_TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

export function resolveStatelessSigningSecret(params: {
  sessionSecret?: string;
  portalTokenSecret?: string;
  tokenSigningSecret?: string;
  superadminPassword?: string;
  superadminEmail?: string;
  projectId?: string;
}): string | null {
  const explicitSecret = String(
    params.sessionSecret ||
      params.portalTokenSecret ||
      params.tokenSigningSecret ||
      ''
  ).trim();
  if (explicitSecret.length > 0) {
    return crypto
      .createHmac('sha256', 'nss-gec-godda-session-secret-v1')
      .update(explicitSecret)
      .digest('hex');
  }
  const superadminPassword = String(params.superadminPassword || '').trim();
  if (superadminPassword.length > 0) {
    const material = `${superadminPassword}|${normalizeEmail(params.superadminEmail || '')}|${String(params.projectId || '').trim()}`;
    return crypto
      .createHmac('sha256', 'nss-gec-godda-superadmin-derived-secret-v1')
      .update(material)
      .digest('hex');
  }
  return null;
}

export function normalizeAdminId(raw: string): string {
  return String(raw || '').trim().toUpperCase();
}

export function isValidAdminId(adminId: string): boolean {
  return /^[A-Z0-9_-]{3,40}$/.test(normalizeAdminId(adminId));
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const cleaned = normalizeEmail(raw);
  return cleaned.length >= 5 && cleaned.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
}

export function timingSafeStringEqual(candidate: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(String(candidate)).digest();
  const hashB = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashSecretScrypt(secret: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifySecretScrypt(candidate: string, salt: string, expectedHash: string): boolean {
  if (!candidate || !salt || !expectedHash) return false;
  try {
    const expectedBuf = Buffer.from(expectedHash, 'hex');
    if (expectedBuf.length !== 64) return false;
    const derivedBuf = crypto.scryptSync(candidate, salt, 64);
    return derivedBuf.length === expectedBuf.length && crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function resolveSuperadminPolicy(params: {
  envEmail?: string;
  envPassword?: string;
  setupRecord?: SuperadminSetupRecord | null;
}): {
  configured: boolean;
  source: 'env' | 'setup' | 'unconfigured';
  email: string | null;
} {
  const cleanEnvEmail = normalizeEmail(params.envEmail || '');
  const cleanEnvPassword = String(params.envPassword || '').trim();
  if (cleanEnvEmail && cleanEnvPassword && isValidEmail(cleanEnvEmail)) {
    return {
      configured: true,
      source: 'env',
      email: cleanEnvEmail,
    };
  }
  const rec = params.setupRecord;
  if (rec && isValidEmail(rec.email) && rec.passwordHash && rec.passwordSalt) {
    return {
      configured: true,
      source: 'setup',
      email: normalizeEmail(rec.email),
    };
  }
  return {
    configured: false,
    source: 'unconfigured',
    email: null,
  };
}

export function verifySuperadminCredentials(params: {
  email: string;
  password: string;
  envEmail?: string;
  envPassword?: string;
  setupRecord?: SuperadminSetupRecord | null;
}): boolean {
  const policy = resolveSuperadminPolicy(params);
  if (!policy.configured || !policy.email) return false;
  const candidateEmail = normalizeEmail(params.email);
  if (!candidateEmail || !params.password) return false;
  if (!timingSafeStringEqual(candidateEmail, policy.email)) return false;

  if (policy.source === 'env') {
    const expectedPassword = String(params.envPassword || '').trim();
    return timingSafeStringEqual(params.password, expectedPassword);
  }
  const rec = params.setupRecord!;
  return verifySecretScrypt(params.password, rec.passwordSalt, rec.passwordHash);
}

export function issuePortalToken(params: {
  role: PortalRole;
  subject: string;
  signingSecret: string;
  ttlMs?: number;
  nowMs?: number;
  adminId?: string;
  displayName?: string;
  permissions?: AdminPermissionMap;
}): { token: string; expiresAt: string; payload: PortalTokenPayload } {
  const now = params.nowMs ?? Date.now();
  const ttl = params.ttlMs ?? PORTAL_TOKEN_TTL_MS;
  const exp = now + ttl;
  const payload: PortalTokenPayload = {
    role: params.role,
    sub: params.subject,
    iat: now,
    exp,
    jti: crypto.randomUUID(),
    ...(params.adminId ? { adminId: params.adminId } : {}),
    ...(params.displayName ? { displayName: params.displayName } : {}),
    ...(params.permissions ? { permissions: params.permissions } : {}),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', params.signingSecret)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
    payload,
  };
}

export function verifyPortalToken(params: {
  token: string | null | undefined;
  signingSecret: string;
  nowMs?: number;
}): { valid: true; payload: PortalTokenPayload } | { valid: false } {
  const token = String(params.token || '').trim();
  if (!token || !params.signingSecret) return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return { valid: false };

  try {
    const expectedSig = crypto
      .createHmac('sha256', params.signingSecret)
      .update(encodedPayload)
      .digest('base64url');
    const sigBuf = Buffer.from(providedSig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false };
    }
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as Partial<PortalTokenPayload>;
    if (parsed.role !== 'admin' && parsed.role !== 'superadmin') return { valid: false };
    if (typeof parsed.sub !== 'string' || !parsed.sub.trim()) return { valid: false };
    if (typeof parsed.exp !== 'number' || parsed.exp <= (params.nowMs ?? Date.now())) {
      return { valid: false };
    }
    return {
      valid: true,
      payload: {
        role: parsed.role,
        sub: parsed.sub,
        iat: Number(parsed.iat || 0),
        exp: parsed.exp,
        jti: String(parsed.jti || ''),
        ...(typeof parsed.adminId === 'string' && parsed.adminId.trim()
          ? { adminId: parsed.adminId.trim() }
          : {}),
        ...(typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? { displayName: parsed.displayName.trim() }
          : {}),
        ...(parsed.permissions && typeof parsed.permissions === 'object'
          ? { permissions: normalizeAdminPermissionMap(parsed.permissions) }
          : {}),
      },
    };
  } catch {
    return { valid: false };
  }
}

export function authorizeRoleAccess(
  verifiedRole: PortalRole | null,
  allowedRoles: readonly PortalRole[]
): 'ok' | 'unauthenticated' | 'forbidden' {
  if (!verifiedRole) return 'unauthenticated';
  if (!allowedRoles.includes(verifiedRole)) return 'forbidden';
  return 'ok';
}

export function toPublicAdminSummary(account: AdminAccountRecord): PublicAdminAccountSummary {
  return {
    id: account.id,
    adminId: account.adminId,
    displayName: account.displayName,
    disabled: Boolean(account.disabled),
    permissionOverrides: normalizeAdminPermissionOverrides(account.permissionOverrides),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    lastLoginAt: account.lastLoginAt || null,
  };
}

export function isSameOriginSafe(
  originHeader: string | undefined,
  hostHeader: string | undefined,
  forwardedHostHeader?: string | string[] | undefined,
  appUrl?: string | undefined
): boolean {
  if (!originHeader) return true;
  let parsedOriginHost = '';
  try {
    parsedOriginHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }
  if (!parsedOriginHost) return false;

  const allowedHosts = new Set<string>();
  const addHosts = (raw: string | string[] | undefined) => {
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const entry of list) {
      for (const part of String(entry).split(',')) {
        const cleaned = part.trim().toLowerCase();
        if (cleaned) allowedHosts.add(cleaned);
      }
    }
  };

  addHosts(hostHeader);
  addHosts(forwardedHostHeader);

  if (appUrl && appUrl.trim()) {
    try {
      const appHost = new URL(appUrl.trim()).host.toLowerCase();
      if (appHost) allowedHosts.add(appHost);
    } catch {
      // Ignore invalid APP_URL
    }
  }

  if (allowedHosts.size === 0) return false;
  return allowedHosts.has(parsedOriginHost);
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export function resolveSafeUploadFilename(mimeType: string): string | null {
  const ext = MIME_TO_EXT[String(mimeType || '').toLowerCase()];
  if (!ext) return null;
  return `nss_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
}
