import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';
import {
  evaluateSpamSubmission,
  RATE_LIMIT_POLICIES,
  SlidingWindowRateLimiter,
  type RateLimitAction,
} from './src/utils/security.js';
import { buildRobotsTxt, buildSitemapXml, normalizeBaseUrl } from './src/utils/seo.js';
import { calculateMerchandiseTotals } from './src/utils/store.js';
import {
  DEFAULT_SERVICE_HOURS_RULES,
  normalizeServiceHoursRules,
  validateServiceHourEntry,
} from './src/utils/hours.js';
import {
  buildVisitorAnalyticsSummary,
  isValidVisitorSessionId,
  recordVisitorSessionEvent,
  VISITOR_COOKIE_NAME,
} from './src/utils/visitorAnalytics.js';
import {
  buildCoordinatorEntryDedupeKey,
  buildCoordinatorPublicLedger,
  MAX_COORDINATOR_CSV_ROWS,
  summarizeCoordinatorVolunteers,
  validateCoordinatorRowInput,
  type CoordinatorHourEntry,
} from './src/utils/coordinatorHours.js';
import {
  isValidVolunteerLookupId,
  normalizeVolunteerIdInput,
} from './src/utils/validation.js';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  findBlockedPermissionForContactInfoUpdate,
  findBlockedPermissionForSettingsUpdate,
  getPermissionLabel,
  normalizeAdminPermissionMap,
  normalizeAdminPermissionOverrides,
  resolveEffectiveAdminPermissions,
  resolvePermissionKeyForCollection,
  resolvePermissionKeyForSiteContentDoc,
  resolvePermissionKeyForUploadSection,
  type AdminPermissionKey,
  type AdminPermissionMap,
} from './src/utils/adminPermissions.js';
import {
  authorizeRoleAccess,
  hashSecretScrypt,
  isSameOriginSafe,
  isValidAdminId,
  isValidEmail,
  issuePortalToken,
  normalizeAdminId,
  normalizeEmail,
  PORTAL_SESSION_COOKIE_NAME,
  PORTAL_TOKEN_TTL_MS,
  resolveSafeUploadFilename,
  resolveStatelessSigningSecret,
  resolveSuperadminPolicy,
  toPublicAdminSummary,
  verifyPortalToken,
  verifySecretScrypt,
  verifySuperadminCredentials,
  type AdminAccountRecord,
  type PortalRole,
} from './src/utils/rbacAuth.js';
import {
  ALL_CMS_COLLECTIONS,
  ALLOWED_SITE_CONTENT_KEYS,
  createStoreManager,
  PUBLIC_CMS_COLLECTIONS,
} from './serverCmsStore.js';
import type {
  MerchandiseProduct,
  NssEvent,
  ServiceHoursRulesConfig,
  StoreSettings,
  UserRole,
} from './src/types/nss.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_ROOT = fs.existsSync(path.resolve(__dirname, 'firebase-applet-config.json'))
  ? __dirname
  : fs.existsSync(path.resolve(__dirname, '..', 'firebase-applet-config.json'))
    ? path.resolve(__dirname, '..')
    : process.cwd();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const VALID_ACTIONS = new Set<RateLimitAction>([
  'blood_donor',
  'contact',
  'verify_certificate',
  'admin_login',
  'admin_password_reset',
  'merchandise_order',
  'track_order',
  'hours_action',
  'lookup_hours',
]);

const limiter = new SlidingWindowRateLimiter();

function loadFirebaseAppletConfig(): { projectId: string; databaseId: string } {
  const envProjectId = String(
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || ''
  ).trim();
  const envDatabaseId = String(
    process.env.FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID || ''
  ).trim();
  const candidates = [
    path.resolve(APP_ROOT, 'firebase-applet-config.json'),
    path.resolve(__dirname, 'firebase-applet-config.json'),
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const configPath of candidates) {
    try {
      if (!fs.existsSync(configPath)) continue;
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      return {
        projectId: raw.projectId || envProjectId,
        databaseId: raw.firestoreDatabaseId || envDatabaseId || '(default)',
      };
    } catch {
      // Try next candidate
    }
  }
  return {
    projectId: envProjectId,
    databaseId: envDatabaseId || '(default)',
  };
}

const { projectId: FIREBASE_PROJECT_ID, databaseId: FIREBASE_DATABASE_ID } = loadFirebaseAppletConfig();
const DEFAULT_BOOTSTRAP_EMAIL = (
  process.env.VITE_BOOTSTRAP_SUPER_ADMIN_EMAIL || 'manoharshpatrakhurd02@gmail.com'
)
  .trim()
  .toLowerCase();

const DEFAULT_SERVER_STORE_SETTINGS: StoreSettings = {
  storeEnabled: true,
  testMode: true,
  codEnabled: true,
  shippingFeeINR: 0,
  freeShippingThresholdINR: 499,
  supportEmail: '',
  supportPhone: '',
};

type FirestoreRestValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
};

function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue ?? '';
  if ('integerValue' in val) return Number(val.integerValue ?? 0);
  if ('doubleValue' in val) return Number(val.doubleValue ?? 0);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map((entry) => decodeFirestoreValue(entry));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreFields(fields?: Record<string, FirestoreRestValue>): Record<string, unknown> {
  if (!fields) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

export function isVercelRuntime(): boolean {
  return Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_ENV);
}

const BUNDLED_DATA_DIR = path.resolve(APP_ROOT, '.data');

function resolveRuntimeDataDir(): string {
  const customDir = String(process.env.NSS_DATA_DIR || '').trim();
  if (customDir) {
    return path.resolve(customDir);
  }
  if (isVercelRuntime()) {
    return os.tmpdir() || '/tmp';
  }
  return BUNDLED_DATA_DIR;
}

function resolveServerlessFallbackSecret(): string | undefined {
  const envDerived = resolveStatelessSigningSecret({
    sessionSecret: process.env.SESSION_SECRET,
    portalTokenSecret: process.env.PORTAL_TOKEN_SECRET,
    tokenSigningSecret: process.env.TOKEN_SIGNING_SECRET,
    superadminPassword: process.env.SUPERADMIN_PASSWORD,
    superadminEmail: process.env.SUPERADMIN_EMAIL,
    projectId: FIREBASE_PROJECT_ID,
  });
  if (envDerived) return envDerived;
  if (!isVercelRuntime()) return undefined;
  const seedMaterial = [
    process.env.RAZORPAY_KEY_SECRET || '',
    process.env.VERCEL_PROJECT_ID || '',
    process.env.VERCEL_URL || '',
    FIREBASE_PROJECT_ID || '',
  ].join('|');
  return crypto
    .createHmac('sha256', 'nss-gec-godda-serverless-token-key-v1')
    .update(seedMaterial)
    .digest('hex');
}

function resolveEffectiveAppUrl(): string | undefined {
  const explicit = String(process.env.APP_URL || '').trim();
  if (explicit) return explicit;
  const prodDomain = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  if (prodDomain) return `https://${prodDomain}`;
  const vercelUrl = String(process.env.VERCEL_URL || '').trim();
  if (vercelUrl) return `https://${vercelUrl}`;
  return undefined;
}

const ANALYTICS_DATA_DIR = resolveRuntimeDataDir();
const storeMgr = createStoreManager(ANALYTICS_DATA_DIR, {
  fallbackSigningSecret: resolveServerlessFallbackSecret(),
  seedDataDir: BUNDLED_DATA_DIR,
  projectId: FIREBASE_PROJECT_ID,
  isVercel: isVercelRuntime(),
  unifiedJsonPath: isVercelRuntime()
    ? String(process.env.NSS_VERCEL_DATA_FILE || '/tmp/nss-data.json').trim() || '/tmp/nss-data.json'
    : undefined,
});

function getPortalTokenSigningSecret(): string {
  return (
    resolveStatelessSigningSecret({
      sessionSecret: process.env.SESSION_SECRET,
      portalTokenSecret: process.env.PORTAL_TOKEN_SECRET,
      tokenSigningSecret: process.env.TOKEN_SIGNING_SECRET,
      superadminPassword: process.env.SUPERADMIN_PASSWORD,
      superadminEmail: process.env.SUPERADMIN_EMAIL,
      projectId: FIREBASE_PROJECT_ID,
    }) || storeMgr.rbacConfig.tokenSigningSecret
  );
}

async function fetchPublicStoreSettings(): Promise<StoreSettings> {
  let merged = { ...DEFAULT_SERVER_STORE_SETTINGS };
  if (FIREBASE_PROJECT_ID) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/siteContent/storeSettings`;
      const resp = await fetch(url);
      if (resp.ok) {
        const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
        const decoded = decodeFirestoreFields(docJson.fields);
        const data = (decoded.data && typeof decoded.data === 'object' ? decoded.data : {}) as Partial<StoreSettings>;
        merged = { ...merged, ...data };
      }
    } catch {
      // Fall back to defaults + local override
    }
  }
  const serverOverride = storeMgr.cmsStore.siteContent.storeSettings;
  if (serverOverride && typeof serverOverride === 'object') {
    merged = { ...merged, ...(serverOverride as Partial<StoreSettings>) };
  }
  return merged;
}

function toMerchProductFromFields(id: string, fields: Record<string, unknown>): MerchandiseProduct {
  return {
    id,
    slug: String(fields.slug || id),
    name: String(fields.name || ''),
    nameHi: typeof fields.nameHi === 'string' ? fields.nameHi : undefined,
    category: String(fields.category || 'Apparel'),
    description: String(fields.description || ''),
    descriptionHi: typeof fields.descriptionHi === 'string' ? fields.descriptionHi : undefined,
    images: Array.isArray(fields.images) ? fields.images.map(String) : [],
    priceINR: Number(fields.priceINR || 0),
    sizes: Array.isArray(fields.sizes) ? fields.sizes.map(String) : ['Free Size'],
    colors: Array.isArray(fields.colors) ? fields.colors.map(String) : ['Official Navy'],
    variantStock:
      fields.variantStock && typeof fields.variantStock === 'object'
        ? (fields.variantStock as Record<string, number>)
        : undefined,
    totalStock: Number(fields.totalStock || 0),
    active: fields.active === true,
    featured: Boolean(fields.featured),
    allowCod: Boolean(fields.allowCod),
    badgeText: typeof fields.badgeText === 'string' ? fields.badgeText : undefined,
  };
}

async function fetchPublicActiveProducts(productIds: string[]): Promise<Map<string, MerchandiseProduct>> {
  const result = new Map<string, MerchandiseProduct>();
  if (productIds.length === 0) return result;
  const uniqueIds = [...new Set(productIds.filter((id) => /^[a-zA-Z0-9_-]{1,80}$/.test(id)))].slice(0, 30);
  const deletedSet = new Set(storeMgr.cmsStore.deletedIds.merchandiseProducts || []);
  const serverProducts = storeMgr.cmsStore.collections.merchandiseProducts || [];

  if (FIREBASE_PROJECT_ID) {
    await Promise.all(
      uniqueIds.map(async (id) => {
        if (deletedSet.has(id)) return;
        try {
          const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/merchandiseProducts/${encodeURIComponent(id)}`;
          const resp = await fetch(url);
          if (!resp.ok) return;
          const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
          const fields = decodeFirestoreFields(docJson.fields);
          if (fields.active !== true) return;
          result.set(id, toMerchProductFromFields(id, fields));
        } catch {
          // Ignore individual lookup failure
        }
      })
    );
  }

  for (const id of uniqueIds) {
    if (deletedSet.has(id)) {
      result.delete(id);
      continue;
    }
    const localProd = serverProducts.find((p) => p.id === id);
    if (localProd) {
      if (localProd.active === true) {
        result.set(id, toMerchProductFromFields(id, localProd));
      } else {
        result.delete(id);
      }
    }
  }

  return result;
}

async function fetchPublicServiceHoursRules(): Promise<ServiceHoursRulesConfig> {
  let base: Partial<ServiceHoursRulesConfig> = {};
  if (FIREBASE_PROJECT_ID) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/siteContent/serviceHoursRules`;
      const resp = await fetch(url);
      if (resp.ok) {
        const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
        const decoded = decodeFirestoreFields(docJson.fields);
        if (decoded.data && typeof decoded.data === 'object') {
          base = decoded.data as Partial<ServiceHoursRulesConfig>;
        }
      }
    } catch {
      // Fallback to local store / defaults
    }
  }
  const serverRules = storeMgr.cmsStore.siteContent.serviceHoursRules;
  if (serverRules && typeof serverRules === 'object') {
    base = { ...base, ...(serverRules as Partial<ServiceHoursRulesConfig>) };
  }
  return normalizeServiceHoursRules(base);
}

async function fetchPublicEventBounds(
  eventId: string
): Promise<Pick<NssEvent, 'allocatedHours' | 'maxHours'> | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(eventId)) return null;
  const deletedSet = new Set(storeMgr.cmsStore.deletedIds.events || []);
  if (deletedSet.has(eventId)) return null;
  const serverEvent = (storeMgr.cmsStore.collections.events || []).find((e) => e.id === eventId);
  if (serverEvent) {
    return {
      allocatedHours: serverEvent.allocatedHours !== undefined ? Number(serverEvent.allocatedHours) : undefined,
      maxHours: serverEvent.maxHours !== undefined ? Number(serverEvent.maxHours) : undefined,
    };
  }
  if (!FIREBASE_PROJECT_ID) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/events/${encodeURIComponent(eventId)}`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
    const fields = decodeFirestoreFields(docJson.fields);
    return {
      allocatedHours: fields.allocatedHours !== undefined ? Number(fields.allocatedHours) : undefined,
      maxHours: fields.maxHours !== undefined ? Number(fields.maxHours) : undefined,
    };
  } catch {
    return null;
  }
}

interface VerifiedFirebaseIdToken {
  uid: string;
  sub: string;
  email?: string;
  email_verified?: boolean;
  role?: string;
  [key: string]: unknown;
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedGoogleCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;

async function fetchGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedGoogleCerts && now < cachedGoogleCerts.expiresAtMs) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase public verification keys (${resp.status}).`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = String(resp.headers.get('cache-control') || '');
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  cachedGoogleCerts = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
}

async function verifyFirebaseIdTokenWithPublicCerts(
  idToken: string,
  projectId: string
): Promise<VerifiedFirebaseIdToken> {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported Firebase ID token header.');
  }
  const certs = await fetchGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown Firebase signing key identifier.');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Invalid Firebase ID token signature.');
  }
  const payload = JSON.parse(
    Buffer.from(payloadB64, 'base64url').toString('utf8')
  ) as Record<string, unknown>;
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = Number(payload.exp);
  const iat = Number(payload.iat);
  const authTime = payload.auth_time !== undefined ? Number(payload.auth_time) : iat;
  if (!Number.isFinite(exp) || exp <= nowSec) {
    throw new Error('Firebase ID token expired.');
  }
  if (!Number.isFinite(iat) || iat > nowSec + 300) {
    throw new Error('Firebase ID token issued in the future.');
  }
  if (Number.isFinite(authTime) && authTime > nowSec + 300) {
    throw new Error('Firebase ID token auth_time invalid.');
  }
  if (payload.aud !== projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new Error('Firebase ID token missing valid subject.');
  }
  return {
    ...payload,
    uid: payload.sub,
    sub: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    email_verified: Boolean(payload.email_verified),
    role: typeof payload.role === 'string' ? payload.role : undefined,
  };
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseIdToken> {
  if (!FIREBASE_PROJECT_ID || FIREBASE_PROJECT_ID === 'remixed-project-id') {
    throw new Error('Firebase projectId is not configured.');
  }
  try {
    const [{ getApp, getApps, initializeApp }, { getAuth }] = await Promise.all([
      import('firebase-admin/app'),
      import('firebase-admin/auth'),
    ]);
    const app = getApps().length
      ? getApp()
      : initializeApp({ projectId: FIREBASE_PROJECT_ID });
    const decoded = await getAuth(app).verifyIdToken(token);
    return {
      ...decoded,
      uid: decoded.uid,
      sub: decoded.sub,
      email: decoded.email,
      email_verified: decoded.email_verified,
      role: typeof decoded.role === 'string' ? decoded.role : undefined,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code;
    const msg = err instanceof Error ? err.message : String(err);
    const isEsmLoaderError =
      code === 'ERR_REQUIRE_ESM' ||
      msg.includes('ERR_REQUIRE_ESM') ||
      msg.includes('require() of ES Module');
    if (!isEsmLoaderError) {
      throw err;
    }
    return verifyFirebaseIdTokenWithPublicCerts(token, FIREBASE_PROJECT_ID);
  }
}

function timingSafeSecretEqual(candidate: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(candidate).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function extractBearerToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 20 ? token : null;
}

function isCompressibleContentType(contentType: string): boolean {
  return /^(text\/|application\/(json|javascript|xml|xhtml\+xml)|image\/svg\+xml)/i.test(contentType);
}

function gzipResponseMiddleware(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (isVercelRuntime()) {
    next();
    return;
  }
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip')) {
    next();
    return;
  }

  const originalSend = res.send.bind(res);
  res.send = ((body?: unknown) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return originalSend(body as never);
    }
    const contentType = String(res.getHeader('Content-Type') || '');
    let buffer: Buffer | null = null;
    if (typeof body === 'string') {
      buffer = Buffer.from(body, 'utf8');
    } else if (Buffer.isBuffer(body)) {
      buffer = body;
    }

    if (buffer && buffer.length >= 1024 && (!contentType || isCompressibleContentType(contentType))) {
      const compressed = gzipSync(buffer);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', String(compressed.length));
      return originalSend(compressed as never);
    }
    return originalSend(body as never);
  }) as express.Response['send'];

  next();
}

function resolveClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const fwdIp = Array.isArray(fwd)
    ? String(fwd[0] || '').trim()
    : typeof fwd === 'string'
      ? fwd.split(',')[0]?.trim() || ''
      : '';
  if (fwdIp) return fwdIp;
  const realIp = String(
    req.headers['x-real-ip'] || req.headers['x-vercel-forwarded-for'] || ''
  )
    .split(',')[0]
    ?.trim();
  if (realIp) return realIp;
  const socketAddr = req.socket?.remoteAddress;
  if (socketAddr) {
    try {
      return req.ip || socketAddr;
    } catch {
      return socketAddr;
    }
  }
  return 'unknown';
}

function isRequestHttps(req: express.Request): boolean {
  if (String(req.headers['x-forwarded-proto'] || '').includes('https')) {
    return true;
  }
  if ((req.socket as { encrypted?: boolean } | undefined)?.encrypted) {
    return true;
  }
  try {
    return Boolean(req.socket && req.secure);
  } catch {
    return false;
  }
}

const sessionLastTrackedMap = new Map<string, number>();
const visitorAnalyticsState = storeMgr.visitorAnalytics;

function scheduleAnalyticsPersist(): void {
  void storeMgr.persistVisitorAnalytics();
}

// ============================================================================
// COORDINATOR SERVICE HOURS STORE (.data/ locally, /tmp/nss-data.json on Vercel)
// ============================================================================

const coordinatorHoursStore = storeMgr.coordinatorHours;

function persistCoordinatorHours(): Promise<void> {
  return storeMgr.persistCoordinatorHours();
}

function makeCoordinatorEntryId(): string {
  return `coord_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

interface VerifiedPortalSession {
  role: PortalRole;
  subject: string;
  displayName?: string;
  adminRecordId?: string;
  tokenPermissions?: AdminPermissionMap;
  expiresAt: string;
}

function getSuperadminEnvCredentials(): { envEmail: string; envPassword: string } {
  return {
    envEmail: String(process.env.SUPERADMIN_EMAIL || '').trim(),
    envPassword: String(process.env.SUPERADMIN_PASSWORD || '').trim(),
  };
}

function getActiveSuperadminPolicy() {
  const { envEmail, envPassword } = getSuperadminEnvCredentials();
  return resolveSuperadminPolicy({
    envEmail,
    envPassword,
    setupRecord: storeMgr.rbacConfig.superadminSetup,
  });
}

function setPortalSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const isHttps = isRequestHttps(req);
  const maxAgeSec = Math.floor(PORTAL_TOKEN_TTL_MS / 1000);
  const cookieAttrs = isHttps
    ? `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
    : `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`;
  res.setHeader('Set-Cookie', cookieAttrs);
}

function clearPortalSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps = isRequestHttps(req);
  const cookieAttrs = isHttps
    ? `${PORTAL_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    : `${PORTAL_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
  res.setHeader('Set-Cookie', cookieAttrs);
}

function extractPortalSession(req: express.Request): VerifiedPortalSession | null {
  const bearer = extractBearerToken(req);
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[PORTAL_SESSION_COOKIE_NAME] || null;
  const candidateToken = bearer || cookieToken;
  if (!candidateToken) return null;

  const verified = verifyPortalToken({
    token: candidateToken,
    signingSecret: getPortalTokenSigningSecret(),
  });
  if (!verified.valid) return null;

  const { role, sub, exp } = verified.payload;
  if (role === 'superadmin') {
    const policy = getActiveSuperadminPolicy();
    if (!policy.configured || !policy.email || normalizeEmail(sub) !== policy.email) {
      return null;
    }
    return {
      role: 'superadmin',
      subject: policy.email,
      displayName: 'Superadmin',
      expiresAt: new Date(exp).toISOString(),
    };
  }

  if (role === 'admin') {
    if (verified.payload.adminId) {
      return {
        role: 'admin',
        subject: verified.payload.adminId,
        displayName: verified.payload.displayName || verified.payload.adminId,
        adminRecordId: sub,
        tokenPermissions: verified.payload.permissions,
        expiresAt: new Date(exp).toISOString(),
      };
    }
    const acc = storeMgr.rbacConfig.adminAccounts.find(
      (a) => a.id === sub || normalizeAdminId(a.adminId) === normalizeAdminId(sub)
    );
    if (acc && !acc.disabled) {
      return {
        role: 'admin',
        subject: acc.adminId,
        displayName: acc.displayName,
        adminRecordId: acc.id,
        expiresAt: new Date(exp).toISOString(),
      };
    }
    return null;
  }

  return null;
}

function requirePortalRoles(
  req: express.Request,
  res: express.Response,
  allowedRoles: readonly PortalRole[]
): VerifiedPortalSession | null {
  res.setHeader('Cache-Control', 'no-store');
  const hasBearer = Boolean(extractBearerToken(req));
  const hasCustomPortalHeader = req.headers['x-nss-portal'] === '1';
  if (
    !hasBearer &&
    !hasCustomPortalHeader &&
    req.method !== 'GET' &&
    req.method !== 'HEAD' &&
    !isSameOriginSafe(
      req.headers.origin,
      req.headers.host,
      req.headers['x-forwarded-host'],
      resolveEffectiveAppUrl()
    )
  ) {
    res.status(403).json({ error: 'Cross-origin mutation blocked.' });
    return null;
  }

  const session = extractPortalSession(req);
  const decision = authorizeRoleAccess(session?.role ?? null, allowedRoles);
  if (decision === 'unauthenticated') {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return null;
  }
  if (decision === 'forbidden') {
    res.status(403).json({
      error: 'Access denied: Superadmin privileges are required for this action.',
    });
    return null;
  }
  return session;
}

function requireSuperadmin(req: express.Request, res: express.Response): VerifiedPortalSession | null {
  return requirePortalRoles(req, res, ['superadmin']);
}

function requireAdminOrSuperadmin(
  req: express.Request,
  res: express.Response
): VerifiedPortalSession | null {
  return requirePortalRoles(req, res, ['admin', 'superadmin']);
}

function resolveSessionEffectivePermissions(
  session: VerifiedPortalSession
): AdminPermissionMap {
  if (session.role === 'superadmin') {
    return { ...DEFAULT_ADMIN_PERMISSIONS };
  }
  if (session.tokenPermissions) {
    return normalizeAdminPermissionMap(session.tokenPermissions, DEFAULT_ADMIN_PERMISSIONS);
  }
  const acc = storeMgr.rbacConfig.adminAccounts.find(
    (a) =>
      (session.adminRecordId && a.id === session.adminRecordId) ||
      normalizeAdminId(a.adminId) === normalizeAdminId(session.subject)
  );
  return resolveEffectiveAdminPermissions(
    storeMgr.rbacConfig.adminPermissions,
    acc?.permissionOverrides
  );
}

function requireAdminSectionPermission(
  session: VerifiedPortalSession,
  res: express.Response,
  permissionKey: AdminPermissionKey
): boolean {
  if (session.role === 'superadmin') return true;
  const perms = resolveSessionEffectivePermissions(session);
  if (!perms[permissionKey]) {
    res.status(403).json({
      error: `Access denied: "${getPermissionLabel(permissionKey)}" editing is disabled for your Admin account.`,
      lockedPermission: permissionKey,
    });
    return false;
  }
  return true;
}

function resolveRazorpayCredentials(): {
  keyId: string;
  keySecret: string;
  source: 'env' | 'override' | 'none';
} {
  const envId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const envSecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (envId && envSecret) {
    return { keyId: envId, keySecret: envSecret, source: 'env' };
  }
  const ov = storeMgr.cmsStore.razorpayOverride;
  if (ov && ov.keyId.trim() && ov.keySecret.trim()) {
    return { keyId: ov.keyId.trim(), keySecret: ov.keySecret.trim(), source: 'override' };
  }
  return { keyId: '', keySecret: '', source: 'none' };
}

async function fetchFirestoreDocWithToken(
  docPath: string,
  idToken: string
): Promise<{ exists: boolean; fields: Record<string, unknown> }> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/${docPath}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (resp.status === 404) {
    return { exists: false, fields: {} };
  }
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Firestore read denied (${resp.status}) on ${docPath}: ${errText}`);
  }
  const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
  return {
    exists: true,
    fields: decodeFirestoreFields(docJson.fields),
  };
}

async function fetchFirestoreAdminAccessProfile(params: {
  uid: string;
  email?: string;
  idToken: string;
  requestedAdminId?: string;
}): Promise<{
  authorized: boolean;
  disabled: boolean;
  role: 'admin' | 'super_admin';
  adminId: string;
  displayName: string;
  effectivePermissions: AdminPermissionMap;
  error?: string;
}> {
  const emptyFallback: { exists: boolean; fields: Record<string, unknown> } = {
    exists: false,
    fields: {},
  };
  const [adminRoleDoc, adminAccountDoc, globalPermsDoc] = await Promise.all([
    fetchFirestoreDocWithToken(`admins/${encodeURIComponent(params.uid)}`, params.idToken),
    fetchFirestoreDocWithToken(`adminAccounts/${encodeURIComponent(params.uid)}`, params.idToken).catch(
      () => emptyFallback
    ),
    fetchFirestoreDocWithToken('adminSettings/globalPermissions', params.idToken).catch(
      () => emptyFallback
    ),
  ]);

  if (!adminRoleDoc.exists) {
    return {
      authorized: false,
      disabled: false,
      role: 'admin',
      adminId: '',
      displayName: '',
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: 'Invalid Admin ID or account does not have Administrator privileges.',
    };
  }

  const role = String(adminRoleDoc.fields.role || '');
  if (role !== 'admin' && role !== 'super_admin') {
    return {
      authorized: false,
      disabled: false,
      role: 'admin',
      adminId: '',
      displayName: '',
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: 'Administrator privileges are not assigned to this account.',
    };
  }

  if (role === 'admin' && !adminAccountDoc.exists) {
    return {
      authorized: false,
      disabled: false,
      role: 'admin',
      adminId: '',
      displayName: '',
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: 'Admin profile not found in Firestore. Contact Superadmin.',
    };
  }

  if (adminAccountDoc.exists && adminAccountDoc.fields.disabled === true) {
    return {
      authorized: false,
      disabled: true,
      role: role === 'super_admin' ? 'super_admin' : 'admin',
      adminId: String(adminAccountDoc.fields.adminId || ''),
      displayName: String(adminAccountDoc.fields.displayName || ''),
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: 'Invalid Admin ID, account disabled, or wrong passcode.',
    };
  }

  const globalPerms = globalPermsDoc.exists
    ? normalizeAdminPermissionMap(globalPermsDoc.fields.permissions, DEFAULT_ADMIN_PERMISSIONS)
    : { ...DEFAULT_ADMIN_PERMISSIONS };

  const overrides = adminAccountDoc.exists
    ? normalizeAdminPermissionOverrides(adminAccountDoc.fields.permissionOverrides)
    : {};

  const effectivePermissions =
    role === 'super_admin' && !adminAccountDoc.exists
      ? { ...DEFAULT_ADMIN_PERMISSIONS }
      : resolveEffectiveAdminPermissions(globalPerms, overrides);

  const resolvedAdminId =
    normalizeAdminId(String(adminAccountDoc.fields.adminId || params.requestedAdminId || '')) ||
    params.email ||
    params.uid;
  const resolvedDisplayName =
    String(adminAccountDoc.fields.displayName || '').trim() || resolvedAdminId;

  return {
    authorized: true,
    disabled: false,
    role: role === 'super_admin' ? 'super_admin' : 'admin',
    adminId: resolvedAdminId,
    displayName: resolvedDisplayName,
    effectivePermissions,
  };
}

async function resolveVerifiedStaffRole(
  uid: string,
  email: string,
  idToken: string
): Promise<UserRole | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  try {
    const adminUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/admins/${encodeURIComponent(uid)}`;
    const resp = await fetch(adminUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (resp.ok) {
      const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
      const fields = decodeFirestoreFields(docJson.fields);
      const role = fields.role;
      if (role === 'super_admin' || role === 'admin' || role === 'programme_officer') {
        return role;
      }
    }
    if (email.toLowerCase() === DEFAULT_BOOTSTRAP_EMAIL) {
      const lockUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/system/superAdminSetup`;
      const lockResp = await fetch(lockUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!lockResp.ok) {
        return 'super_admin';
      }
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeVercelRewritePath(req: express.Request): void {
  const rawUrl = req.url || '/';
  if (!rawUrl.includes('__vercel_path=')) return;
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const vercelPath = parsed.searchParams.get('__vercel_path');
    if (vercelPath) {
      const safePath = vercelPath.startsWith('/') ? vercelPath : `/${vercelPath}`;
      const isAllowedTarget =
        safePath === '/api' ||
        safePath.startsWith('/api/') ||
        safePath.startsWith('/uploads/') ||
        safePath === '/robots.txt' ||
        safePath === '/sitemap.xml';
      if (isAllowedTarget) {
        parsed.searchParams.delete('__vercel_path');
        const qs = parsed.searchParams.toString();
        req.url = qs ? `${safePath}?${qs}` : safePath;
      }
    }
  } catch {
    // Keep original req.url if malformed
  }
}

export interface CreateServerAppOptions {
  includeFrontend?: boolean;
}

export async function createServerApp(
  options: CreateServerAppOptions = {}
): Promise<express.Express> {
  const includeFrontend = options.includeFrontend ?? true;
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((req, _res, next) => {
    normalizeVercelRewritePath(req);
    next();
  });
  app.use(gzipResponseMiddleware);

  // Security & caching headers safe for AI Studio preview iframe and Firebase Auth popups
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.path.startsWith('/src/assets/images/')) {
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    }
    next();
  });

  const smallJsonParser = express.json({ limit: '512kb' });
  const importJsonParser = express.json({ limit: '2mb' });
  const uploadJsonParser = express.json({ limit: '15mb' });
  app.use((req, res, next) => {
    const rawReq = req as express.Request & { _body?: boolean };
    if (rawReq._body) {
      next();
      return;
    }
    if (req.body !== undefined) {
      if (Buffer.isBuffer(req.body) || typeof req.body === 'string') {
        const textBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
        if (/json/i.test(String(req.headers['content-type'] || '')) || textBody.trim().startsWith('{')) {
          try {
            req.body = textBody.trim() ? JSON.parse(textBody) : {};
          } catch (err) {
            res.status(400).json({
              error: 'Invalid JSON request body.',
              details: err instanceof Error ? err.message : String(err),
            });
            return;
          }
        }
      }
      rawReq._body = true;
      next();
      return;
    }
    if (req.path === '/api/admin/upload' || req.path === '/api/superadmin/upload') {
      uploadJsonParser(req, res, next);
      return;
    }
    if (
      req.path === '/api/coordinator/hours/import' ||
      req.path === '/api/admin/hours/import'
    ) {
      importJsonParser(req, res, next);
      return;
    }
    smallJsonParser(req, res, next);
  });

  // Serve strictly validated uploaded media from disk or in-memory fallback
  app.get('/uploads/:filename', (req, res) => {
    const rawName = String(req.params.filename || '').trim();
    if (!/^nss_[0-9]+_[a-f0-9]+\.(jpg|png|webp|pdf)$/i.test(rawName)) {
      res.status(404).end();
      return;
    }
    const fileBuf = storeMgr.readUploadedFile(rawName);
    if (!fileBuf) {
      res.status(404).end();
      return;
    }
    const ext = path.extname(rawName).toLowerCase();
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.pdf'
            ? 'application/pdf'
            : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(fileBuf);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'nss-gec-godda-security-gateway' });
  });

  app.post('/api/security/check-submission', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      action?: string;
      honeypot?: string;
      formLoadedAt?: number;
    };

    const action = body.action as RateLimitAction | undefined;
    if (!action || !VALID_ACTIONS.has(action)) {
      res.status(400).json({ allowed: false, error: 'Unsupported submission action.' });
      return;
    }

    const isFormSubmission = action === 'blood_donor' || action === 'contact';
    if (isFormSubmission) {
      const spamCheck = evaluateSpamSubmission({
        honeypot: typeof body.honeypot === 'string' ? body.honeypot : '',
        formLoadedAt: typeof body.formLoadedAt === 'number' ? body.formLoadedAt : undefined,
      });
      if (!spamCheck.ok) {
        res.status(400).json({ allowed: false, error: spamCheck.reason });
        return;
      }
    }

    const clientIp = resolveClientIp(req);
    const policy = RATE_LIMIT_POLICIES[action];
    const bucketKey = `${action}:${clientIp}`;
    const decision = limiter.checkAndRecord(bucketKey, policy.maxRequests, policy.windowMs);

    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({
        allowed: false,
        retryAfterSeconds: decision.retryAfterSeconds,
        error: `Too many requests from this network. Please wait ${decision.retryAfterSeconds} seconds before trying again.`,
      });
      return;
    }

    res.json({
      allowed: true,
      remaining: decision.remaining,
    });
  });

  // Official NSS GEC Godda Website Visitor Analytics (Privacy-Safe, Session-Deduplicated)
  app.get('/api/analytics/public-stats', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      totalVisits: visitorAnalyticsState.totalVisits,
      uniqueVisitors: visitorAnalyticsState.uniqueVisitors,
    });
  });

  app.post('/api/analytics/visit', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cookies = parseCookies(req.headers.cookie);
    const existingCookie = cookies[VISITOR_COOKIE_NAME];
    const hasValidCookie = isValidVisitorSessionId(existingCookie);
    const clientIp = resolveClientIp(req);

    if (!hasValidCookie) {
      // Rate-limit new anonymous session cookie minting per IP to deter synthetic inflation
      const mintDecision = limiter.checkAndRecord(`visitor_mint:${clientIp}`, 15, 60 * 1000);
      if (!mintDecision.allowed) {
        res.json({
          tracked: false,
          totalVisits: visitorAnalyticsState.totalVisits,
          uniqueVisitors: visitorAnalyticsState.uniqueVisitors,
        });
        return;
      }
    }

    const visitorId = hasValidCookie ? existingCookie : crypto.randomUUID().replace(/-/g, '_');
    if (!hasValidCookie) {
      const isHttps = isRequestHttps(req);
      const cookieAttrs = isHttps
        ? `${VISITOR_COOKIE_NAME}=${encodeURIComponent(visitorId)}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=None; Partitioned`
        : `${VISITOR_COOKIE_NAME}=${encodeURIComponent(visitorId)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`;
      res.setHeader('Set-Cookie', cookieAttrs);
    }

    const result = recordVisitorSessionEvent({
      state: visitorAnalyticsState,
      visitorId,
      nowMs: Date.now(),
      sessionLastTrackedMap,
    });

    if (result.tracked) {
      scheduleAnalyticsPersist();
    }

    res.json(result);
  });

  app.get('/api/analytics/admin-details', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const portalSession = extractPortalSession(req);
    if (portalSession) {
      const summary = buildVisitorAnalyticsSummary(visitorAnalyticsState);
      res.json({
        totalVisits: summary.totalVisits,
        uniqueVisitors: summary.uniqueVisitors,
        todayVisits: summary.todayVisits,
        todayUniqueVisitors: summary.todayUniqueVisitors,
        last7DaysVisits: summary.last7DaysVisits,
        lastVisitAt: summary.lastVisitAt,
        role: portalSession.role === 'superadmin' ? 'super_admin' : 'admin',
        dailySeries: summary.dailySeries,
        metricDefinitions: {
          totalVisits:
            'Total deduplicated homepage sessions across all time (30-minute cooldown per session cookie prevents page-refresh inflation).',
          uniqueVisitors:
            'Distinct browser visitor sessions identified by privacy-safe HttpOnly token without storing raw IP addresses.',
          deduplicationWindowMinutes: 30,
        },
      });
      return;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required to inspect analytics.' });
      return;
    }

    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded.email_verified || !decoded.email) {
        res.status(403).json({ error: 'Verified institutional email required.' });
        return;
      }
      const staffRole = await resolveVerifiedStaffRole(decoded.uid, decoded.email, token);
      if (!staffRole) {
        res.status(403).json({ error: 'Authorized unit administrator role required.' });
        return;
      }

      const summary = buildVisitorAnalyticsSummary(visitorAnalyticsState);
      const isAdminOrSuper = staffRole === 'super_admin' || staffRole === 'admin';

      res.json({
        totalVisits: summary.totalVisits,
        uniqueVisitors: summary.uniqueVisitors,
        todayVisits: summary.todayVisits,
        todayUniqueVisitors: summary.todayUniqueVisitors,
        last7DaysVisits: summary.last7DaysVisits,
        lastVisitAt: isAdminOrSuper ? summary.lastVisitAt : null,
        role: staffRole,
        dailySeries: isAdminOrSuper ? summary.dailySeries : summary.dailySeries.slice(-7),
        metricDefinitions: {
          totalVisits:
            'Total deduplicated homepage sessions across all time (30-minute cooldown per session cookie prevents page-refresh inflation).',
          uniqueVisitors:
            'Distinct browser visitor sessions identified by privacy-safe HttpOnly token without storing raw IP addresses.',
          deduplicationWindowMinutes: 30,
        },
      });
    } catch {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }
  });

  // Admin bootstrap policy metadata (never leaks secret values or PII)
  app.get('/api/admin/bootstrap-policy', (_req, res) => {
    const bootstrapKeyConfigured = Boolean((process.env.ADMIN_BOOTSTRAP_KEY || '').trim());
    res.json({
      setupKeyRequired: bootstrapKeyConfigured,
      projectId: FIREBASE_PROJECT_ID,
    });
  });

  // Cryptographically verifies Firebase ID token using firebase-admin/auth (requires no IAM)
  app.post('/api/admin/verify-session', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ verified: false, error: 'Missing Authorization Bearer token.' });
      return;
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      res.json({
        verified: true,
        uid: decoded.uid,
        email: decoded.email || '',
        emailVerified: Boolean(decoded.email_verified),
        customClaimsRole: typeof decoded.role === 'string' ? decoded.role : null,
        projectId: FIREBASE_PROJECT_ID,
      });
    } catch {
      res.status(401).json({ verified: false, error: 'Invalid or expired Firebase ID token.' });
    }
  });

  // Authorizes one-time Super Admin bootstrap claim before Firestore lock is written
  app.post('/api/admin/authorize-bootstrap', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`bootstrap:${clientIp}`, 10, 15 * 60 * 1000);
    if (!rateDecision.allowed) {
      res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        authorized: false,
        error: `Too many setup attempts. Wait ${rateDecision.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ authorized: false, error: 'Sign in with Firebase Auth first.' });
      return;
    }

    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded.email_verified || !decoded.email) {
        res.status(403).json({
          authorized: false,
          error: 'Verify your email address before activating Super Admin privileges.',
        });
        return;
      }

      const configuredKey = (process.env.ADMIN_BOOTSTRAP_KEY || '').trim();
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        setupKey?: string;
      };

      if (configuredKey.length > 0) {
        const providedKey = typeof body.setupKey === 'string' ? body.setupKey.trim() : '';
        if (!providedKey || !timingSafeSecretEqual(providedKey, configuredKey)) {
          res.status(403).json({
            authorized: false,
            error: 'Invalid or missing Initial Super Admin Setup Passcode.',
          });
          return;
        }
      } else if (decoded.email.toLowerCase() !== DEFAULT_BOOTSTRAP_EMAIL) {
        res.status(403).json({
          authorized: false,
          error: 'Only the designated institutional Super Admin email can run initial web setup.',
        });
        return;
      }

      res.json({
        authorized: true,
        uid: decoded.uid,
        email: decoded.email.toLowerCase(),
      });
    } catch {
      res.status(401).json({ authorized: false, error: 'Invalid Firebase authentication token.' });
    }
  });

  // Authenticated Firebase ID token server-side validation for NSS service hours bounds & rules
  app.post('/api/hours/validate-action', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const policy = RATE_LIMIT_POLICIES.hours_action;
    const rateDecision = limiter.checkAndRecord(`hours_action:${clientIp}`, policy.maxRequests, policy.windowMs);
    if (!rateDecision.allowed) {
      res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        valid: false,
        error: `Too many service hours requests. Wait ${rateDecision.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ valid: false, error: 'Authentication required to validate service hours.' });
      return;
    }

    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded.email_verified) {
        res.status(403).json({ valid: false, error: 'Verified institutional account required.' });
        return;
      }
    } catch {
      res.status(401).json({ valid: false, error: 'Invalid or expired Firebase authentication token.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      actionType?: 'record_attendance' | 'approve_hours' | 'reject_hours' | 'correct_hours';
      eventId?: string;
      status?: 'Present' | 'Absent' | 'Excused';
      hoursCredited?: number;
      reason?: string;
    };

    const status = body.status;
    if (status !== 'Present' && status !== 'Absent' && status !== 'Excused') {
      res.status(400).json({ valid: false, error: 'Attendance status must be Present, Absent, or Excused.' });
      return;
    }

    const requiresReason = body.actionType === 'reject_hours' || body.actionType === 'correct_hours';
    const [rules, eventBounds] = await Promise.all([
      fetchPublicServiceHoursRules(),
      typeof body.eventId === 'string' && body.eventId.trim()
        ? fetchPublicEventBounds(body.eventId.trim())
        : Promise.resolve(null),
    ]);

    const validation = validateServiceHourEntry({
      status,
      hoursCredited: Number(body.hoursCredited ?? 0),
      rules,
      event: eventBounds,
      requiresReason,
      reason: body.reason,
    });

    if (!validation.valid) {
      res.status(400).json({
        valid: false,
        error: validation.error || 'Service hours entry failed institutional validation.',
        effectiveMaxHours: validation.effectiveMaxHours,
      });
      return;
    }

    res.json({
      valid: true,
      normalizedHours: validation.normalizedHours,
      effectiveMaxHours: validation.effectiveMaxHours,
      requireApproval: rules.requireApproval,
    });
  });

  // Official Merchandise Store Gateway & Server-Authoritative Pricing Validation
  app.get('/api/merchandise/gateway-status', (_req, res) => {
    const { keyId, source } = resolveRazorpayCredentials();
    res.json({
      razorpayConfigured: source !== 'none',
      keyId: keyId || null,
    });
  });

  app.post('/api/merchandise/validate-order', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`merch_validate:${clientIp}`, 30, 5 * 60 * 1000);
    if (!rateDecision.allowed) {
      res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        valid: false,
        error: `Too many requests. Wait ${rateDecision.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      items?: Array<{ productId?: string; size?: string; color?: string; quantity?: number }>;
    };
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({ valid: false, error: 'Order must contain between 1 and 30 line items.' });
      return;
    }

    try {
      const productIds = rawItems.map((it) => String(it.productId || ''));
      const [storeSettings, productMap] = await Promise.all([
        fetchPublicStoreSettings(),
        fetchPublicActiveProducts(productIds),
      ]);

      const lines = rawItems.map((it) => {
        const productId = String(it.productId || '').trim();
        const product = productMap.get(productId);
        if (!product) {
          throw new Error(`Requested merchandise item (${productId || 'unknown'}) is unavailable or inactive.`);
        }
        return {
          product,
          size: String(it.size || ''),
          color: String(it.color || ''),
          quantity: Number(it.quantity || 0),
        };
      });

      const calculated = calculateMerchandiseTotals(lines, storeSettings);
      res.json({
        valid: true,
        ...calculated,
        testMode: storeSettings.testMode,
      });
    } catch (err) {
      res.status(400).json({
        valid: false,
        error: err instanceof Error ? err.message : 'Unable to validate merchandise order.',
      });
    }
  });

  app.post('/api/merchandise/razorpay/create-order', async (req, res) => {
    const { keyId, keySecret } = resolveRazorpayCredentials();
    if (!keyId || !keySecret) {
      res.status(503).json({
        error: 'Live Razorpay gateway credentials are not configured on the server.',
      });
      return;
    }

    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`razorpay_create:${clientIp}`, 12, 10 * 60 * 1000);
    if (!rateDecision.allowed) {
      res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        error: `Too many payment requests. Wait ${rateDecision.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      items?: Array<{ productId?: string; size?: string; color?: string; quantity?: number }>;
      receipt?: string;
    };
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({ error: 'Order must contain between 1 and 30 line items.' });
      return;
    }

    try {
      const productIds = rawItems.map((it) => String(it.productId || ''));
      const [storeSettings, productMap] = await Promise.all([
        fetchPublicStoreSettings(),
        fetchPublicActiveProducts(productIds),
      ]);
      const lines = rawItems.map((it) => {
        const productId = String(it.productId || '').trim();
        const product = productMap.get(productId);
        if (!product) {
          throw new Error(`Requested merchandise item (${productId || 'unknown'}) is unavailable or inactive.`);
        }
        return {
          product,
          size: String(it.size || ''),
          color: String(it.color || ''),
          quantity: Number(it.quantity || 0),
        };
      });

      const calculated = calculateMerchandiseTotals(lines, storeSettings);
      const amountPaise = Math.max(100, Math.round(calculated.totalINR * 100));
      const safeReceipt = String(body.receipt || `nss_ord_${Date.now()}`)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 40);

      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: safeReceipt,
        }),
      });

      if (!rzpResp.ok) {
        res.status(502).json({ error: 'Unable to initiate Razorpay payment order.' });
        return;
      }

      const rzpOrder = (await rzpResp.json()) as { id?: string; amount?: number; currency?: string };
      res.json({
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency || 'INR',
        keyId,
        calculated,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to create Razorpay payment order.',
      });
    }
  });

  app.post('/api/merchandise/razorpay/verify', (req, res) => {
    const { keySecret } = resolveRazorpayCredentials();
    if (!keySecret) {
      res.status(503).json({ verified: false, error: 'Razorpay secret is not configured.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };
    const orderId = String(body.razorpay_order_id || '').trim();
    const paymentId = String(body.razorpay_payment_id || '').trim();
    const signature = String(body.razorpay_signature || '').trim();
    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ verified: false, error: 'Missing Razorpay verification fields.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    const verified = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
    if (!verified) {
      res.status(400).json({ verified: false, error: 'Payment signature mismatch.' });
      return;
    }
    res.json({ verified: true, orderId, paymentId, signature });
  });

  // ============================================================================
  // RBAC PORTAL AUTHENTICATION (/api/auth/*, /api/admin/auth/*, /api/superadmin/auth/*)
  // ============================================================================

  app.get('/api/auth/session', (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const session = extractPortalSession(req);
      if (!session) {
        res.json({ authenticated: false });
        return;
      }
      res.json({
        authenticated: true,
        role: session.role,
        subject: session.subject,
        displayName: session.displayName || session.subject,
        permissions: resolveSessionEffectivePermissions(session),
        expiresAt: session.expiresAt,
      });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      console.error('Auth session verification error:', err);
      res.status(500).json({ error: 'Unable to verify session.', details });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      clearPortalSessionCookie(req, res);
      res.json({ ok: true });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: 'Logout failed.', details });
    }
  });

  app.get('/api/admin/auth/status', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        firebaseAuthBacked: true,
      });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: 'Unable to inspect admin auth status.', details });
    }
  });

  const handleAdminLogin: express.RequestHandler = async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const clientIp = resolveClientIp(req);
      const rateDecision = limiter.checkAndRecord(`admin_portal_login:${clientIp}`, 15, 15 * 60 * 1000);
      if (!rateDecision.allowed) {
        res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
        res.status(429).json({
          error: `Too many login attempts. Wait ${rateDecision.retryAfterSeconds} seconds before trying again.`,
        });
        return;
      }

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ error: 'Invalid login payload.' });
        return;
      }

      const body = req.body as {
        firebaseIdToken?: unknown;
        adminId?: unknown;
      };
      const firebaseIdToken =
        typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
      const requestedAdminId =
        typeof body.adminId === 'string' ? body.adminId.trim() : '';

      if (!firebaseIdToken || firebaseIdToken.length < 20) {
        res.status(400).json({
          error: 'Firebase authentication token is required. Sign in with your Admin ID or Google account.',
        });
        return;
      }

      const decoded = await verifyFirebaseIdToken(firebaseIdToken);
      const profile = await fetchFirestoreAdminAccessProfile({
        uid: decoded.uid,
        email: decoded.email,
        idToken: firebaseIdToken,
        requestedAdminId,
      });

      if (!profile.authorized) {
        res.status(profile.disabled ? 403 : 401).json({
          error: profile.error || 'Invalid Admin ID, account disabled, or wrong passcode.',
        });
        return;
      }

      const issued = issuePortalToken({
        role: 'admin',
        subject: decoded.uid,
        signingSecret: getPortalTokenSigningSecret(),
        adminId: profile.adminId,
        displayName: profile.displayName,
        permissions: profile.effectivePermissions,
      });
      setPortalSessionCookie(req, res, issued.token);

      res.json({
        authenticated: true,
        role: 'admin',
        subject: profile.adminId,
        displayName: profile.displayName,
        permissions: profile.effectivePermissions,
        token: issued.token,
        expiresAt: issued.expiresAt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[auth] Admin login error:', msg);
      res.status(401).json({
        error: msg.includes('Firebase ID token') || msg.includes('expired')
          ? 'Invalid or expired Firebase sign-in session. Please try signing in again.'
          : msg || 'Internal server error during Admin sign-in.',
      });
    }
  };
  app.post('/api/admin/login', handleAdminLogin);
  app.post('/api/admin/auth/login', handleAdminLogin);

  app.get('/api/superadmin/auth/status', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const policy = getActiveSuperadminPolicy();
      res.json({
        configured: policy.configured,
        source: policy.source,
      });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: 'Unable to inspect superadmin auth status.', details });
    }
  });

  const handleSuperadminSetup: express.RequestHandler = async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const clientIp = resolveClientIp(req);
      const rateDecision = limiter.checkAndRecord(`superadmin_setup:${clientIp}`, 10, 15 * 60 * 1000);
      if (!rateDecision.allowed) {
        res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
        res.status(429).json({
          error: `Too many setup attempts. Wait ${rateDecision.retryAfterSeconds} seconds.`,
        });
        return;
      }

      const policy = getActiveSuperadminPolicy();
      if (policy.configured) {
        res.status(409).json({
          error: 'Superadmin credentials are already configured and locked. Please sign in.',
        });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        email?: unknown;
        password?: unknown;
      };
      const email = normalizeEmail(String(body.email || ''));
      const password = typeof body.password === 'string' ? body.password : '';

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Enter a valid Superadmin email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Superadmin password must be between 8 and 128 characters.' });
        return;
      }

      const { salt, hash } = hashSecretScrypt(password);
      const nowIso = new Date().toISOString();
      storeMgr.rbacConfig.superadminSetup = {
        email,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await storeMgr.persistRbac();

      const issued = issuePortalToken({
        role: 'superadmin',
        subject: email,
        signingSecret: getPortalTokenSigningSecret(),
      });
      setPortalSessionCookie(req, res, issued.token);

      res.json({
        authenticated: true,
        role: 'superadmin',
        subject: email,
        displayName: 'Superadmin',
        token: issued.token,
        expiresAt: issued.expiresAt,
        source: 'setup',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err || 'Superadmin setup failed.');
      console.error('Superadmin setup error:', err);
      res.status(500).json({ error: message });
    }
  };
  app.post('/api/superadmin/setup', handleSuperadminSetup);
  app.post('/api/superadmin/auth/setup', handleSuperadminSetup);

  const handleSuperadminLogin: express.RequestHandler = (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const clientIp = resolveClientIp(req);
      const rateDecision = limiter.checkAndRecord(`superadmin_login:${clientIp}`, 10, 15 * 60 * 1000);
      if (!rateDecision.allowed) {
        res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
        res.status(429).json({
          error: `Too many login attempts. Wait ${rateDecision.retryAfterSeconds} seconds before trying again.`,
        });
        return;
      }

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ error: 'Invalid login payload.' });
        return;
      }

      const body = req.body as {
        email?: unknown;
        password?: unknown;
      };
      const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!email || !isValidEmail(email) || !password || password.length > 256) {
        res.status(400).json({ error: 'Enter a valid Superadmin email address and password.' });
        return;
      }

      const policy = getActiveSuperadminPolicy();
      if (!policy.configured || !policy.email) {
        console.warn('[auth] Superadmin login attempted while Superadmin credentials are not configured.');
        res.status(409).json({
          error: 'Superadmin account is not set up yet. Complete initial setup first.',
        });
        return;
      }

      const { envEmail, envPassword } = getSuperadminEnvCredentials();

      const ok = verifySuperadminCredentials({
        email,
        password,
        envEmail,
        envPassword,
        setupRecord: storeMgr.rbacConfig.superadminSetup,
      });
      if (!ok) {
        console.warn('[auth] Superadmin login rejected: invalid credentials', {
          source: policy.source,
          emailMatched: timingSafeSecretEqual(email, policy.email),
        });
        res.status(401).json({ error: 'Invalid Superadmin email or password.' });
        return;
      }

      const issued = issuePortalToken({
        role: 'superadmin',
        subject: policy.email,
        signingSecret: getPortalTokenSigningSecret(),
      });
      setPortalSessionCookie(req, res, issued.token);

      res.json({
        authenticated: true,
        role: 'superadmin',
        subject: policy.email,
        displayName: 'Superadmin',
        token: issued.token,
        expiresAt: issued.expiresAt,
        source: policy.source,
      });
    } catch (err) {
      console.error(
        '[auth] Superadmin login internal error:',
        err instanceof Error ? { name: err.name, message: err.message } : String(err)
      );
      res.status(500).json({ error: 'Internal server error during Superadmin sign-in.' });
    }
  };
  app.post('/api/superadmin/login', handleSuperadminLogin);
  app.post('/api/superadmin/auth/login', handleSuperadminLogin);

  // ============================================================================
  // SUPERADMIN-ONLY ENDPOINTS (/api/superadmin/*) — STRICTLY BLOCKED FOR ADMIN ROLE (403)
  // ============================================================================

  app.get('/api/superadmin/admins', (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    res.json({
      accounts: storeMgr.rbacConfig.adminAccounts.map(toPublicAdminSummary),
    });
  });

  app.post('/api/superadmin/admins', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      adminId?: unknown;
      displayName?: unknown;
      passcode?: unknown;
    };
    const adminId = normalizeAdminId(String(body.adminId || ''));
    const displayName = String(body.displayName || '').trim().slice(0, 80);
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';

    if (!isValidAdminId(adminId)) {
      res.status(400).json({
        error: 'Admin ID must be 3–40 characters using letters, numbers, hyphens, or underscores.',
      });
      return;
    }
    if (displayName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Admin Passcode must be between 6 and 128 characters.' });
      return;
    }
    if (
      storeMgr.rbacConfig.adminAccounts.some(
        (a) => normalizeAdminId(a.adminId) === adminId
      )
    ) {
      res.status(409).json({ error: `Admin ID "${adminId}" already exists.` });
      return;
    }

    const { salt, hash } = hashSecretScrypt(passcode);
    const nowIso = new Date().toISOString();
    const record: AdminAccountRecord = {
      id: `adm_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
      adminId,
      displayName,
      passcodeSalt: salt,
      passcodeHash: hash,
      disabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: null,
    };
    storeMgr.rbacConfig.adminAccounts.unshift(record);
    await storeMgr.persistRbac();

    res.status(201).json({
      account: toPublicAdminSummary(record),
    });
  });

  app.put('/api/superadmin/admins/:id', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const id = String(req.params.id || '').trim();
    const idx = storeMgr.rbacConfig.adminAccounts.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }

    const existing = storeMgr.rbacConfig.adminAccounts[idx];
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      adminId?: unknown;
      displayName?: unknown;
      passcode?: unknown;
      disabled?: unknown;
      permissionOverrides?: unknown;
    };

    let nextAdminId = existing.adminId;
    if (body.adminId !== undefined) {
      const candidateId = normalizeAdminId(String(body.adminId || ''));
      if (!isValidAdminId(candidateId)) {
        res.status(400).json({ error: 'Invalid Admin ID format.' });
        return;
      }
      if (
        storeMgr.rbacConfig.adminAccounts.some(
          (a) => a.id !== id && normalizeAdminId(a.adminId) === candidateId
        )
      ) {
        res.status(409).json({ error: `Admin ID "${candidateId}" already exists.` });
        return;
      }
      nextAdminId = candidateId;
    }

    let nextDisplayName = existing.displayName;
    if (body.displayName !== undefined) {
      const candidateName = String(body.displayName || '').trim().slice(0, 80);
      if (candidateName.length < 2) {
        res.status(400).json({ error: 'Display name must be at least 2 characters.' });
        return;
      }
      nextDisplayName = candidateName;
    }

    let nextSalt = existing.passcodeSalt;
    let nextHash = existing.passcodeHash;
    if (typeof body.passcode === 'string' && body.passcode.length > 0) {
      if (body.passcode.length < 6 || body.passcode.length > 128) {
        res.status(400).json({ error: 'Admin Passcode must be between 6 and 128 characters.' });
        return;
      }
      const hashed = hashSecretScrypt(body.passcode);
      nextSalt = hashed.salt;
      nextHash = hashed.hash;
    }

    const nextDisabled =
      typeof body.disabled === 'boolean' ? body.disabled : existing.disabled;
    const nextOverrides =
      body.permissionOverrides !== undefined
        ? normalizeAdminPermissionOverrides(body.permissionOverrides)
        : existing.permissionOverrides;

    const updated: AdminAccountRecord = {
      ...existing,
      adminId: nextAdminId,
      displayName: nextDisplayName,
      passcodeSalt: nextSalt,
      passcodeHash: nextHash,
      disabled: nextDisabled,
      permissionOverrides: nextOverrides,
      updatedAt: new Date().toISOString(),
    };
    storeMgr.rbacConfig.adminAccounts[idx] = updated;
    await storeMgr.persistRbac();

    res.json({
      account: toPublicAdminSummary(updated),
    });
  });

  app.delete('/api/superadmin/admins/:id', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const id = String(req.params.id || '').trim();
    const before = storeMgr.rbacConfig.adminAccounts.length;
    storeMgr.rbacConfig.adminAccounts = storeMgr.rbacConfig.adminAccounts.filter(
      (a) => a.id !== id
    );
    if (storeMgr.rbacConfig.adminAccounts.length === before) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }
    await storeMgr.persistRbac();
    res.json({ deletedId: id });
  });

  app.get('/api/superadmin/permissions', (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    res.json({
      globalPermissions: normalizeAdminPermissionMap(
        storeMgr.rbacConfig.adminPermissions,
        DEFAULT_ADMIN_PERMISSIONS
      ),
      accounts: storeMgr.rbacConfig.adminAccounts.map(toPublicAdminSummary),
    });
  });

  app.put('/api/superadmin/permissions', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      globalPermissions?: unknown;
      accountOverrides?: Record<string, unknown>;
    };

    if (body.globalPermissions && typeof body.globalPermissions === 'object') {
      storeMgr.rbacConfig.adminPermissions = normalizeAdminPermissionMap(
        body.globalPermissions,
        storeMgr.rbacConfig.adminPermissions
      );
    }

    if (body.accountOverrides && typeof body.accountOverrides === 'object') {
      const nowIso = new Date().toISOString();
      storeMgr.rbacConfig.adminAccounts = storeMgr.rbacConfig.adminAccounts.map((acc) => {
        if (!(acc.id in body.accountOverrides!)) return acc;
        return {
          ...acc,
          permissionOverrides: normalizeAdminPermissionOverrides(body.accountOverrides![acc.id]),
          updatedAt: nowIso,
        };
      });
    }

    await storeMgr.persistRbac();
    res.json({
      globalPermissions: storeMgr.rbacConfig.adminPermissions,
      accounts: storeMgr.rbacConfig.adminAccounts.map(toPublicAdminSummary),
    });
  });

  app.get('/api/superadmin/cms/overview', (req, res) => {
    const session = requireSuperadmin(req, res);
    if (!session) return;
    const policy = getActiveSuperadminPolicy();
    const gw = resolveRazorpayCredentials();
    res.json({
      siteContent: storeMgr.cmsStore.siteContent,
      collections: storeMgr.cmsStore.collections,
      deletedIds: storeMgr.cmsStore.deletedIds,
      superadmin: {
        email: policy.email,
        source: policy.source,
      },
      gateway: {
        razorpayConfigured: gw.source !== 'none',
        keyId: gw.keyId || '',
        source: gw.source,
      },
      analytics: buildVisitorAnalyticsSummary(visitorAnalyticsState),
      updatedAt: storeMgr.cmsStore.updatedAt,
    });
  });

  app.put('/api/superadmin/cms/site-content/:docKey', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const docKey = String(req.params.docKey || '').trim();
    if (!ALLOWED_SITE_CONTENT_KEYS.has(docKey)) {
      res.status(400).json({ error: 'Invalid site content key.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      data?: Record<string, unknown>;
    };
    if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
      res.status(400).json({ error: 'Expected object payload under "data".' });
      return;
    }
    storeMgr.cmsStore.siteContent[docKey] = body.data;
    await storeMgr.persistCms();
    res.json({ docKey, data: body.data, updatedAt: storeMgr.cmsStore.updatedAt });
  });

  app.post('/api/superadmin/cms/:collection', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const collectionName = String(req.params.collection || '').trim();
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      res.status(400).json({ error: 'Unsupported CMS collection.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const explicitId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : null;
    const item = storeMgr.upsertCollectionItem(collectionName, explicitId, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });

  app.put('/api/superadmin/cms/:collection/:id', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const collectionName = String(req.params.collection || '').trim();
    const id = String(req.params.id || '').trim();
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid collection or record ID.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const item = storeMgr.upsertCollectionItem(collectionName, id, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });

  app.delete('/api/superadmin/cms/:collection/:id', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const collectionName = String(req.params.collection || '').trim();
    const id = String(req.params.id || '').trim();
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid collection or record ID.' });
      return;
    }
    storeMgr.deleteCollectionItem(collectionName, id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, items: storeMgr.cmsStore.collections[collectionName] });
  });

  app.get('/api/superadmin/razorpay', (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const gw = resolveRazorpayCredentials();
    res.json({
      razorpayConfigured: gw.source !== 'none',
      keyId: gw.keyId || '',
      source: gw.source,
    });
  });

  app.put('/api/superadmin/razorpay', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      clearOverride?: boolean;
      keyId?: string;
      keySecret?: string;
    };
    if (body.clearOverride) {
      storeMgr.cmsStore.razorpayOverride = null;
      await storeMgr.persistCms();
      const gw = resolveRazorpayCredentials();
      res.json({ razorpayConfigured: gw.source !== 'none', keyId: gw.keyId || '', source: gw.source });
      return;
    }
    const keyId = String(body.keyId || '').trim();
    const keySecret = String(body.keySecret || '').trim();
    if (!keyId || !keySecret) {
      res.status(400).json({ error: 'Both Razorpay Key ID and Key Secret are required.' });
      return;
    }
    storeMgr.cmsStore.razorpayOverride = {
      keyId,
      keySecret,
      updatedAt: new Date().toISOString(),
    };
    await storeMgr.persistCms();
    const gw = resolveRazorpayCredentials();
    res.json({
      razorpayConfigured: gw.source !== 'none',
      keyId: gw.keyId || '',
      source: gw.source,
    });
  });

  app.post('/api/superadmin/upload', async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      mimeType?: string;
      dataBase64?: string;
    };
    const filename = resolveSafeUploadFilename(String(body.mimeType || ''));
    if (!filename) {
      res.status(400).json({ error: 'Unsupported media file type.' });
      return;
    }
    const buf = Buffer.from(String(body.dataBase64 || ''), 'base64');
    const maxBytes = body.mimeType === 'application/pdf' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (!buf.length || buf.length > maxBytes) {
      res.status(400).json({ error: 'Uploaded file is empty or exceeds allowed size limit.' });
      return;
    }
    const url = await storeMgr.saveUploadedFile(filename, buf);
    res.json({ url });
  });

  // ============================================================================
  // ADMIN WORKSPACE ENDPOINTS (/api/admin/* — Expanded Modules + Granular RBAC)
  // Superadmin retains full access; Admins are strictly enforced against permissions &
  // always blocked (403) from Admin management, Superadmin credentials, and Razorpay secrets.
  // ============================================================================

  app.get('/api/admin/permissions', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;

    const rawFirebaseToken = req.headers['x-firebase-id-token'];
    const firebaseIdToken =
      typeof rawFirebaseToken === 'string' ? rawFirebaseToken.trim() : '';

    if (session.role === 'admin' && firebaseIdToken.length > 20) {
      try {
        const decoded = await verifyFirebaseIdToken(firebaseIdToken);
        if (!session.adminRecordId || decoded.uid === session.adminRecordId) {
          const profile = await fetchFirestoreAdminAccessProfile({
            uid: decoded.uid,
            email: decoded.email,
            idToken: firebaseIdToken,
            requestedAdminId: session.subject,
          });
          if (!profile.authorized) {
            clearPortalSessionCookie(req, res);
            res.status(403).json({
              error: profile.error || 'Admin account disabled or revoked.',
            });
            return;
          }
          const issued = issuePortalToken({
            role: 'admin',
            subject: decoded.uid,
            signingSecret: getPortalTokenSigningSecret(),
            adminId: profile.adminId,
            displayName: profile.displayName,
            permissions: profile.effectivePermissions,
          });
          setPortalSessionCookie(req, res, issued.token);
          res.json({
            role: 'admin',
            permissions: profile.effectivePermissions,
            refreshedToken: issued.token,
          });
          return;
        }
      } catch {
        // Fall through to cached signed session permissions
      }
    }

    res.json({
      role: session.role,
      permissions: resolveSessionEffectivePermissions(session),
    });
  });

  app.get('/api/admin/cms/overview', (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    res.json({
      siteContent: storeMgr.cmsStore.siteContent,
      collections: storeMgr.cmsStore.collections,
      deletedIds: storeMgr.cmsStore.deletedIds,
      permissions: resolveSessionEffectivePermissions(session),
      analytics: buildVisitorAnalyticsSummary(visitorAnalyticsState),
      updatedAt: storeMgr.cmsStore.updatedAt,
    });
  });

  app.put('/api/admin/cms/site-content/:docKey', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const docKey = String(req.params.docKey || '').trim();
    if (!ALLOWED_SITE_CONTENT_KEYS.has(docKey)) {
      res.status(400).json({ error: 'Invalid site content key.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      data?: Record<string, unknown>;
    };
    if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
      res.status(400).json({ error: 'Expected object payload under "data".' });
      return;
    }

    let nextDataToStore: Record<string, unknown> = body.data;

    if (session.role === 'admin') {
      const perms = resolveSessionEffectivePermissions(session);
      const targetPerm = resolvePermissionKeyForSiteContentDoc(docKey);
      if (!targetPerm) {
        res.status(403).json({ error: 'Access denied for this website setting.' });
        return;
      }
      if (targetPerm === 'composite_settings') {
        const existingSettings = storeMgr.cmsStore.siteContent.settings || {};
        const blocked = findBlockedPermissionForSettingsUpdate(
          existingSettings,
          body.data,
          perms
        );
        if (blocked) {
          res.status(403).json({
            error: `Access denied: "${getPermissionLabel(blocked)}" editing is disabled for your Admin account.`,
            lockedPermission: blocked,
          });
          return;
        }
        nextDataToStore = { ...existingSettings, ...body.data };
      } else if (targetPerm === 'composite_contactInfo') {
        const existingContact = storeMgr.cmsStore.siteContent.contactInfo || {};
        const blocked = findBlockedPermissionForContactInfoUpdate(
          existingContact,
          body.data,
          perms
        );
        if (blocked) {
          res.status(403).json({
            error: `Access denied: "${getPermissionLabel(blocked)}" editing is disabled for your Admin account.`,
            lockedPermission: blocked,
          });
          return;
        }
        nextDataToStore = { ...existingContact, ...body.data };
      } else {
        if (!requireAdminSectionPermission(session, res, targetPerm)) return;
      }
    }

    storeMgr.cmsStore.siteContent[docKey] = nextDataToStore;
    await storeMgr.persistCms();
    res.json({ docKey, data: nextDataToStore, updatedAt: storeMgr.cmsStore.updatedAt });
  });

  app.post('/api/admin/cms/:collection', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const collectionName = String(req.params.collection || '').trim();
    if (collectionName === 'admins') {
      res.status(403).json({
        error: 'Access denied: Admin and Superadmin account records can only be managed in /superadmin.',
      });
      return;
    }
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      res.status(400).json({ error: 'Unsupported CMS collection.' });
      return;
    }
    const permKey = resolvePermissionKeyForCollection(collectionName);
    if (session.role === 'admin') {
      if (!permKey || !requireAdminSectionPermission(session, res, permKey)) return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const explicitId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : null;
    const item = storeMgr.upsertCollectionItem(collectionName, explicitId, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });

  app.put('/api/admin/cms/:collection/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const collectionName = String(req.params.collection || '').trim();
    const id = String(req.params.id || '').trim();
    if (collectionName === 'admins') {
      res.status(403).json({
        error: 'Access denied: Admin and Superadmin account records can only be managed in /superadmin.',
      });
      return;
    }
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid collection or record ID.' });
      return;
    }
    const permKey = resolvePermissionKeyForCollection(collectionName);
    if (session.role === 'admin') {
      if (!permKey || !requireAdminSectionPermission(session, res, permKey)) return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const item = storeMgr.upsertCollectionItem(collectionName, id, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });

  app.delete('/api/admin/cms/:collection/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const collectionName = String(req.params.collection || '').trim();
    const id = String(req.params.id || '').trim();
    if (collectionName === 'admins') {
      res.status(403).json({
        error: 'Access denied: Admin and Superadmin account records can only be managed in /superadmin.',
      });
      return;
    }
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid collection or record ID.' });
      return;
    }
    const permKey = resolvePermissionKeyForCollection(collectionName);
    if (session.role === 'admin') {
      if (!permKey || !requireAdminSectionPermission(session, res, permKey)) return;
    }

    storeMgr.deleteCollectionItem(collectionName, id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, items: storeMgr.cmsStore.collections[collectionName] });
  });

  app.post('/api/admin/upload', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      mimeType?: string;
      dataBase64?: string;
      section?: string;
    };
    if (session.role === 'admin') {
      const requestedPerm = resolvePermissionKeyForUploadSection(body.section || '');
      if (requestedPerm) {
        if (!requireAdminSectionPermission(session, res, requestedPerm)) return;
      } else {
        const perms = resolveSessionEffectivePermissions(session);
        const anyMediaAllowed =
          perms.gallery ||
          perms.activities_events ||
          perms.notices ||
          perms.hero_banner ||
          perms.objectives ||
          perms.merchandise ||
          perms.certificates ||
          perms.support_contact;
        if (!anyMediaAllowed) {
          res.status(403).json({ error: 'Access denied: media uploads are disabled for your Admin account.' });
          return;
        }
      }
    }

    const mimeType = String(body.mimeType || '');
    const filename = resolveSafeUploadFilename(mimeType);
    if (!filename) {
      res.status(400).json({ error: 'Unsupported file type. Upload JPG, PNG, WebP, or PDF.' });
      return;
    }
    const buf = Buffer.from(String(body.dataBase64 || ''), 'base64');
    const maxBytes = mimeType === 'application/pdf' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (!buf.length || buf.length > maxBytes) {
      res.status(400).json({ error: 'Uploaded file is empty or exceeds allowed size limit.' });
      return;
    }
    const url = await storeMgr.saveUploadedFile(filename, buf);
    res.json({ url });
  });

  app.get('/api/admin/gallery', (req, res) => {
    if (!requireAdminOrSuperadmin(req, res)) return;
    res.json({
      albums: storeMgr.cmsStore.collections.galleryAlbums || [],
      items: storeMgr.cmsStore.collections.galleryItems || [],
      deletedAlbumIds: storeMgr.cmsStore.deletedIds.galleryAlbums || [],
      deletedItemIds: storeMgr.cmsStore.deletedIds.galleryItems || [],
    });
  });

  app.post('/api/admin/gallery/albums', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'gallery')) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const album = storeMgr.upsertCollectionItem('galleryAlbums', null, body);
    await storeMgr.persistCms();
    res.json({ album, albums: storeMgr.cmsStore.collections.galleryAlbums });
  });

  app.put('/api/admin/gallery/albums/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'gallery')) return;
    const id = String(req.params.id || '').trim();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const album = storeMgr.upsertCollectionItem('galleryAlbums', id, body);
    await storeMgr.persistCms();
    res.json({ album, albums: storeMgr.cmsStore.collections.galleryAlbums });
  });

  app.delete('/api/admin/gallery/albums/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'gallery')) return;
    const id = String(req.params.id || '').trim();
    storeMgr.deleteCollectionItem('galleryAlbums', id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, albums: storeMgr.cmsStore.collections.galleryAlbums });
  });

  app.post('/api/admin/gallery/items', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'gallery')) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const item = storeMgr.upsertCollectionItem('galleryItems', null, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections.galleryItems });
  });

  app.delete('/api/admin/gallery/items/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'gallery')) return;
    const id = String(req.params.id || '').trim();
    storeMgr.deleteCollectionItem('galleryItems', id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, items: storeMgr.cmsStore.collections.galleryItems });
  });

  app.get('/api/admin/activities', (req, res) => {
    if (!requireAdminOrSuperadmin(req, res)) return;
    res.json({
      activities: storeMgr.cmsStore.collections.activities || [],
      events: storeMgr.cmsStore.collections.events || [],
      deletedActivityIds: storeMgr.cmsStore.deletedIds.activities || [],
      deletedEventIds: storeMgr.cmsStore.deletedIds.events || [],
    });
  });

  app.post('/api/admin/activities', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'activities_events')) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const activity = storeMgr.upsertCollectionItem('activities', null, body);
    await storeMgr.persistCms();
    res.json({ activity, activities: storeMgr.cmsStore.collections.activities });
  });

  app.put('/api/admin/activities/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'activities_events')) return;
    const id = String(req.params.id || '').trim();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const activity = storeMgr.upsertCollectionItem('activities', id, body);
    await storeMgr.persistCms();
    res.json({ activity, activities: storeMgr.cmsStore.collections.activities });
  });

  app.delete('/api/admin/activities/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'activities_events')) return;
    const id = String(req.params.id || '').trim();
    storeMgr.deleteCollectionItem('activities', id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, activities: storeMgr.cmsStore.collections.activities });
  });

  app.post('/api/admin/events', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'activities_events')) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const event = storeMgr.upsertCollectionItem('events', null, body);
    await storeMgr.persistCms();
    res.json({ event, events: storeMgr.cmsStore.collections.events });
  });

  app.put('/api/admin/events/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'activities_events')) return;
    const id = String(req.params.id || '').trim();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const event = storeMgr.upsertCollectionItem('events', id, body);
    await storeMgr.persistCms();
    res.json({ event, events: storeMgr.cmsStore.collections.events });
  });

  app.delete('/api/admin/events/:id', async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'activities_events')) return;
    const id = String(req.params.id || '').trim();
    storeMgr.deleteCollectionItem('events', id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, events: storeMgr.cmsStore.collections.events });
  });

  // ============================================================================
  // VOLUNTEER HOURS CRUD (/api/admin/hours/* & /api/coordinator/hours/*)
  // ============================================================================

  const handleGetHours: express.RequestHandler = (req, res) => {
    if (!requireAdminOrSuperadmin(req, res)) return;
    res.json({
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: coordinatorHoursStore.updatedAt || null,
    });
  };
  app.get('/api/admin/hours', handleGetHours);
  app.get('/api/coordinator/hours', handleGetHours);

  const handleImportHours: express.RequestHandler = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'volunteers_hours')) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      rows?: unknown[];
      mode?: 'merge' | 'replace';
    };

    const rawRows = Array.isArray(body.rows) ? body.rows : [];
    if (rawRows.length === 0) {
      res.status(400).json({ error: 'No CSV rows provided for import.' });
      return;
    }
    if (rawRows.length > MAX_COORDINATOR_CSV_ROWS) {
      res.status(400).json({
        error: `Import exceeds maximum of ${MAX_COORDINATOR_CSV_ROWS} rows per batch.`,
      });
      return;
    }

    const validatedRows = [];
    for (let i = 0; i < rawRows.length; i += 1) {
      const check = validateCoordinatorRowInput((rawRows[i] || {}) as Record<string, unknown>);
      if (!check.ok) {
        res.status(400).json({ error: `Row ${i + 1}: ${check.error}` });
        return;
      }
      validatedRows.push(check.value);
    }

    const nowIso = new Date().toISOString();
    const mode = body.mode === 'replace' ? 'replace' : 'merge';

    let createdCount = 0;
    let updatedCount = 0;

    if (mode === 'replace') {
      const nextEntries: CoordinatorHourEntry[] = validatedRows.map((row) => ({
        id: makeCoordinatorEntryId(),
        ...row,
        updatedAt: nowIso,
      }));
      createdCount = nextEntries.length;
      coordinatorHoursStore.entries = nextEntries;
    } else {
      const indexByKey = new Map<string, number>();
      const working = [...coordinatorHoursStore.entries];
      working.forEach((entry, idx) => {
        indexByKey.set(buildCoordinatorEntryDedupeKey(entry), idx);
      });

      for (const row of validatedRows) {
        const key = buildCoordinatorEntryDedupeKey(row);
        const existingIdx = indexByKey.get(key);
        if (existingIdx !== undefined) {
          working[existingIdx] = {
            ...working[existingIdx],
            ...row,
            updatedAt: nowIso,
          };
          updatedCount += 1;
        } else {
          working.push({
            id: makeCoordinatorEntryId(),
            ...row,
            updatedAt: nowIso,
          });
          indexByKey.set(key, working.length - 1);
          createdCount += 1;
        }
      }
      coordinatorHoursStore.entries = working;
    }

    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();

    res.json({
      importedCount: validatedRows.length,
      createdCount,
      updatedCount,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso,
    });
  };
  app.post('/api/admin/hours/import', handleImportHours);
  app.post('/api/coordinator/hours/import', handleImportHours);

  const handleAddHoursEntry: express.RequestHandler = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'volunteers_hours')) return;
    const check = validateCoordinatorRowInput(
      (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
    );
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const nowIso = new Date().toISOString();
    const newEntry: CoordinatorHourEntry = {
      id: makeCoordinatorEntryId(),
      ...check.value,
      updatedAt: nowIso,
    };

    coordinatorHoursStore.entries = [newEntry, ...coordinatorHoursStore.entries];
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();

    res.json({
      entry: newEntry,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso,
    });
  };
  app.post('/api/admin/hours/entry', handleAddHoursEntry);
  app.post('/api/coordinator/hours/entry', handleAddHoursEntry);

  const handleUpdateHoursEntry: express.RequestHandler = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'volunteers_hours')) return;
    const entryId = String(req.params.id || '').trim();
    const idx = coordinatorHoursStore.entries.findIndex((e) => e.id === entryId);
    if (idx === -1) {
      res.status(404).json({ error: 'Volunteer hour entry not found.' });
      return;
    }

    const check = validateCoordinatorRowInput(
      (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
    );
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const nowIso = new Date().toISOString();
    const updated: CoordinatorHourEntry = {
      ...coordinatorHoursStore.entries[idx],
      ...check.value,
      updatedAt: nowIso,
    };
    coordinatorHoursStore.entries[idx] = updated;
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();

    res.json({
      entry: updated,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso,
    });
  };
  app.put('/api/admin/hours/entry/:id', handleUpdateHoursEntry);
  app.put('/api/coordinator/hours/entry/:id', handleUpdateHoursEntry);

  const handleDeleteHoursEntry: express.RequestHandler = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'volunteers_hours')) return;
    const entryId = String(req.params.id || '').trim();
    const beforeLen = coordinatorHoursStore.entries.length;
    coordinatorHoursStore.entries = coordinatorHoursStore.entries.filter((e) => e.id !== entryId);
    if (coordinatorHoursStore.entries.length === beforeLen) {
      res.status(404).json({ error: 'Volunteer hour entry not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();

    res.json({
      deletedId: entryId,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso,
    });
  };
  app.delete('/api/admin/hours/entry/:id', handleDeleteHoursEntry);
  app.delete('/api/coordinator/hours/entry/:id', handleDeleteHoursEntry);

  const handleUpdateHoursVolunteer: express.RequestHandler = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'volunteers_hours')) return;
    const targetVid = normalizeVolunteerIdInput(req.params.volunteerId || '');
    if (!targetVid || !isValidVolunteerLookupId(targetVid)) {
      res.status(400).json({ error: 'Invalid Volunteer ID.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      newVolunteerId?: unknown;
      name?: unknown;
      branchBatch?: unknown;
    };

    const nextVid = normalizeVolunteerIdInput(String(body.newVolunteerId ?? targetVid));
    if (!nextVid || !isValidVolunteerLookupId(nextVid)) {
      res.status(400).json({
        error: 'Volunteer ID must be 4–40 characters using letters, numbers, hyphens, or underscores.',
      });
      return;
    }
    const nextName = String(body.name ?? '').trim().slice(0, 120);
    if (nextName.length < 2) {
      res.status(400).json({ error: 'Volunteer name must be at least 2 characters.' });
      return;
    }
    const nextBranchBatch = String(body.branchBatch ?? '').trim().slice(0, 120) || 'GEC Godda';

    let touched = 0;
    const nowIso = new Date().toISOString();
    coordinatorHoursStore.entries = coordinatorHoursStore.entries.map((entry) => {
      if (normalizeVolunteerIdInput(entry.volunteerId) !== targetVid) {
        return entry;
      }
      touched += 1;
      return {
        ...entry,
        volunteerId: nextVid,
        name: nextName,
        branchBatch: nextBranchBatch,
        updatedAt: nowIso,
      };
    });

    if (touched === 0) {
      res.status(404).json({ error: 'Volunteer ID not found in ledger.' });
      return;
    }

    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();

    res.json({
      updatedEntriesCount: touched,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso,
    });
  };
  app.put('/api/admin/hours/volunteer/:volunteerId', handleUpdateHoursVolunteer);
  app.put('/api/coordinator/hours/volunteer/:volunteerId', handleUpdateHoursVolunteer);

  const handleDeleteHoursVolunteer: express.RequestHandler = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, 'volunteers_hours')) return;
    const targetVid = normalizeVolunteerIdInput(req.params.volunteerId || '');
    if (!targetVid || !isValidVolunteerLookupId(targetVid)) {
      res.status(400).json({ error: 'Invalid Volunteer ID.' });
      return;
    }

    const beforeLen = coordinatorHoursStore.entries.length;
    coordinatorHoursStore.entries = coordinatorHoursStore.entries.filter(
      (e) => normalizeVolunteerIdInput(e.volunteerId) !== targetVid
    );
    if (coordinatorHoursStore.entries.length === beforeLen) {
      res.status(404).json({ error: 'Volunteer ID not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();

    res.json({
      deletedVolunteerId: targetVid,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso,
    });
  };
  app.delete('/api/admin/hours/volunteer/:volunteerId', handleDeleteHoursVolunteer);
  app.delete('/api/coordinator/hours/volunteer/:volunteerId', handleDeleteHoursVolunteer);

  // ============================================================================
  // PUBLIC CMS READ ENDPOINTS (Safe non-PII merged layer for frontend pages)
  // ============================================================================

  app.get('/api/public/cms/site-content/:docKey', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const docKey = String(req.params.docKey || '').trim();
    if (!ALLOWED_SITE_CONTENT_KEYS.has(docKey)) {
      res.status(404).json({ error: 'Not found.' });
      return;
    }
    res.json({ data: storeMgr.cmsStore.siteContent[docKey] || null });
  });

  app.get('/api/public/cms/collection/:collectionName', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const col = String(req.params.collectionName || '').trim();
    if (!PUBLIC_CMS_COLLECTIONS.has(col)) {
      res.status(404).json({ error: 'Collection not found or non-public.' });
      return;
    }
    const rawItems = storeMgr.cmsStore.collections[col] || [];
    // Never leak Draft/Archived/Hidden/Inactive items publicly
    const publicItems = rawItems.filter((item) => {
      if (col === 'merchandiseProducts') return item.active === true;
      if ('publishStatus' in item) return item.publishStatus === 'Published';
      return true;
    });
    res.json({
      items: publicItems,
      hiddenOrEditedIds: rawItems.map((i) => i.id),
      deletedIds: storeMgr.cmsStore.deletedIds[col] || [],
    });
  });

  app.get('/api/public/cms/verify-certificate/:certId', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cleaned = String(req.params.certId || '').trim().toUpperCase();
    const list = storeMgr.cmsStore.collections.certificateVerifications || [];
    const found = list.find(
      (c) => String(c.certificateId || c.id || '').toUpperCase() === cleaned
    );
    if (!found) {
      res.status(404).json({ found: false });
      return;
    }
    res.json({ found: true, record: found });
  });

  app.get('/api/public/cms/track-order/:orderNumber', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cleaned = String(req.params.orderNumber || '').trim().toUpperCase();
    const list = storeMgr.cmsStore.collections.merchandiseOrderTrackers || [];
    const found = list.find(
      (t) => String(t.orderNumber || t.id || '').toUpperCase() === cleaned
    );
    if (!found) {
      res.status(404).json({ found: false });
      return;
    }
    res.json({ found: true, tracker: found });
  });

  // Public single-ID My Hours lookup (returns aggregated non-PII ledger for an exact Volunteer_ID)
  app.get('/api/public-hours/:volunteerId', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`public_hours:${clientIp}`, 60, 5 * 60 * 1000);
    if (!rateDecision.allowed) {
      res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        error: `Too many lookup requests. Please wait ${rateDecision.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const normalizedId = normalizeVolunteerIdInput(req.params.volunteerId || '');
    if (!normalizedId || !isValidVolunteerLookupId(normalizedId)) {
      res.status(400).json({ error: 'Invalid NSS Volunteer ID format.' });
      return;
    }

    const ledger = buildCoordinatorPublicLedger(normalizedId, coordinatorHoursStore.entries);
    if (!ledger) {
      res.status(404).json({ found: false });
      return;
    }

    res.json({ found: true, ledger });
  });

  // Return JSON 404 for unknown /api routes rather than falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.get('/robots.txt', (req, res) => {
    const proto = isRequestHttps(req) ? 'https' : 'http';
    const inferredOrigin = resolveEffectiveAppUrl() || `${proto}://${req.get('host')}`;
    const baseUrl = normalizeBaseUrl(inferredOrigin);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(baseUrl));
  });

  app.get('/sitemap.xml', (req, res) => {
    const proto = isRequestHttps(req) ? 'https' : 'http';
    const inferredOrigin = resolveEffectiveAppUrl() || `${proto}://${req.get('host')}`;
    const baseUrl = normalizeBaseUrl(inferredOrigin);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(baseUrl));
  });

  if (includeFrontend) {
    if (process.env.NODE_ENV !== 'production' && !isVercelRuntime()) {
      const viteModuleName = 'vite';
      const { createServer: createViteServer } = (await import(viteModuleName)) as typeof import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.resolve(APP_ROOT, 'dist');
      app.use(
        express.static(distPath, {
          setHeaders(res, filePath) {
            if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (filePath.endsWith('.html')) {
              res.setHeader('Cache-Control', 'no-cache');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=604800');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? Number((err as { status: number }).status)
        : typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? Number((err as { statusCode: number }).statusCode)
          : 500;
    const message = err instanceof Error ? err.message : String(err || 'Unknown server error');
    console.error('Unhandled Express error:', err);
    res.status(status).json({
      error: message,
    });
  });

  return app;
}

let cachedVercelAppPromise: Promise<express.Express> | null = null;

export function getVercelApp(): Promise<express.Express> {
  if (!cachedVercelAppPromise) {
    cachedVercelAppPromise = createServerApp({ includeFrontend: false }).catch((err) => {
      cachedVercelAppPromise = null;
      throw err;
    });
  }
  return cachedVercelAppPromise;
}

function isDirectServerEntrypoint(): boolean {
  if (isVercelRuntime() || !process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(__filename);
  }
}

async function startStandaloneServer() {
  const app = await createServerApp({ includeFrontend: true });
  app.listen(PORT, HOST, () => {
    console.log(`NSS GEC Godda server listening on http://${HOST}:${PORT}`);
  });
}

if (isDirectServerEntrypoint()) {
  void startStandaloneServer();
}
