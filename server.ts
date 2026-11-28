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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const VALID_ACTIONS = new Set<RateLimitAction>([
  'register',
  'blood_donor',
  'contact',
  'track_application',
  'verify_certificate',
  'admin_login',
  'admin_password_reset',
]);

const limiter = new SlidingWindowRateLimiter();

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    return raw.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const DEFAULT_BOOTSTRAP_EMAIL = (
  process.env.VITE_BOOTSTRAP_SUPER_ADMIN_EMAIL || 'manoharshpatrakhurd02@gmail.com'
)
  .trim()
  .toLowerCase();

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
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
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

    const isFormSubmission = action === 'register' || action === 'blood_donor' || action === 'contact';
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
