import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import {
  evaluateSpamSubmission,
  RATE_LIMIT_POLICIES,
  SlidingWindowRateLimiter,
  type RateLimitAction,
} from './src/utils/security.ts';
import { buildRobotsTxt, buildSitemapXml, normalizeBaseUrl } from './src/utils/seo.ts';
import { calculateMerchandiseTotals } from './src/utils/store.ts';
import {
  DEFAULT_SERVICE_HOURS_RULES,
  normalizeServiceHoursRules,
  validateServiceHourEntry,
} from './src/utils/hours.ts';
import type {
  MerchandiseProduct,
  NssEvent,
  ServiceHoursRulesConfig,
  StoreSettings,
} from './src/types/nss.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    return {
      projectId: raw.projectId || '',
      databaseId: raw.firestoreDatabaseId || '(default)',
    };
  } catch {
    return { projectId: '', databaseId: '(default)' };
  }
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

async function fetchPublicStoreSettings(): Promise<StoreSettings> {
  if (!FIREBASE_PROJECT_ID) return DEFAULT_SERVER_STORE_SETTINGS;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/siteContent/storeSettings`;
    const resp = await fetch(url);
    if (!resp.ok) return DEFAULT_SERVER_STORE_SETTINGS;
    const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
    const decoded = decodeFirestoreFields(docJson.fields);
    const data = (decoded.data && typeof decoded.data === 'object' ? decoded.data : {}) as Partial<StoreSettings>;
    return {
      ...DEFAULT_SERVER_STORE_SETTINGS,
      ...data,
    };
  } catch {
    return DEFAULT_SERVER_STORE_SETTINGS;
  }
}

async function fetchPublicActiveProducts(productIds: string[]): Promise<Map<string, MerchandiseProduct>> {
  const result = new Map<string, MerchandiseProduct>();
  if (!FIREBASE_PROJECT_ID || productIds.length === 0) return result;
  const uniqueIds = [...new Set(productIds.filter((id) => /^[a-zA-Z0-9_-]{1,80}$/.test(id)))].slice(0, 30);
  await Promise.all(
    uniqueIds.map(async (id) => {
      try {
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/merchandiseProducts/${encodeURIComponent(id)}`;
        const resp = await fetch(url);
        if (!resp.ok) return;
        const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
        const fields = decodeFirestoreFields(docJson.fields);
        if (fields.active !== true) return;
        result.set(id, {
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
          active: true,
          featured: Boolean(fields.featured),
          allowCod: Boolean(fields.allowCod),
          badgeText: typeof fields.badgeText === 'string' ? fields.badgeText : undefined,
        });
      } catch {
        // Ignore individual lookup failure; validation will reject missing product
      }
    })
  );
  return result;
}

async function fetchPublicServiceHoursRules(): Promise<ServiceHoursRulesConfig> {
  if (!FIREBASE_PROJECT_ID) return DEFAULT_SERVICE_HOURS_RULES;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/siteContent/serviceHoursRules`;
    const resp = await fetch(url);
    if (!resp.ok) return DEFAULT_SERVICE_HOURS_RULES;
    const docJson = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
    const decoded = decodeFirestoreFields(docJson.fields);
    const data = (decoded.data && typeof decoded.data === 'object'
      ? decoded.data
      : {}) as Partial<ServiceHoursRulesConfig>;
    return normalizeServiceHoursRules(data);
  } catch {
    return DEFAULT_SERVICE_HOURS_RULES;
  }
}

async function fetchPublicEventBounds(
  eventId: string
): Promise<Pick<NssEvent, 'allocatedHours' | 'maxHours'> | null> {
  if (!FIREBASE_PROJECT_ID || !/^[a-zA-Z0-9_-]{1,128}$/.test(eventId)) return null;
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

function getAdminAuth() {
  if (!FIREBASE_PROJECT_ID || FIREBASE_PROJECT_ID === 'remixed-project-id') {
    throw new Error('Firebase projectId is not configured.');
  }
  const app = getApps().length
    ? getApp()
    : initializeApp({ projectId: FIREBASE_PROJECT_ID });
  return getAuth(app);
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
  return req.ip || req.socket.remoteAddress || 'unknown';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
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

  app.use(express.json({ limit: '32kb' }));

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
      const decoded = await getAdminAuth().verifyIdToken(token);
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
      const decoded = await getAdminAuth().verifyIdToken(token);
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
      const decoded = await getAdminAuth().verifyIdToken(token);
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
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    res.json({
      razorpayConfigured: Boolean(keyId && keySecret),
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
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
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
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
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

  // Return JSON 404 for unknown /api routes rather than falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.get('/robots.txt', (req, res) => {
    const inferredOrigin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const baseUrl = normalizeBaseUrl(inferredOrigin);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(baseUrl));
  });

  app.get('/sitemap.xml', (req, res) => {
    const inferredOrigin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const baseUrl = normalizeBaseUrl(inferredOrigin);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(baseUrl));
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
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

  app.listen(PORT, HOST, () => {
    console.log(`NSS GEC Godda server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
