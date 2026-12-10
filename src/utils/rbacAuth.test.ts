import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authorizeRoleAccess,
  hashSecretScrypt,
  isSameOriginSafe,
  isValidAdminId,
  isValidEmail,
  issuePortalToken,
  normalizeAdminId,
  normalizeEmail,
  resolveSafeUploadFilename,
  resolveStatelessSigningSecret,
  resolveSuperadminPolicy,
  timingSafeStringEqual,
  toPublicAdminSummary,
  verifyPortalToken,
  verifySecretScrypt,
  verifySuperadminCredentials,
  type AdminAccountRecord,
  type SuperadminSetupRecord,
} from './rbacAuth.ts';
import {
  ADMIN_PERMISSION_DEFINITIONS,
  DEFAULT_ADMIN_PERMISSIONS,
  findBlockedPermissionForContactInfoUpdate,
  findBlockedPermissionForSettingsUpdate,
  normalizeAdminPermissionMap,
  normalizeAdminPermissionOverrides,
  resolveEffectiveAdminPermissions,
  resolvePermissionKeyForCollection,
  resolvePermissionKeyForSiteContentDoc,
} from './adminPermissions.ts';

test('normalizeAdminId and isValidAdminId enforce institutional ID constraints', () => {
  assert.equal(normalizeAdminId('  nss-coord-01 '), 'NSS-COORD-01');
  assert.equal(isValidAdminId('NSS-COORD-01'), true);
  assert.equal(isValidAdminId('admin_2026'), true);
  assert.equal(isValidAdminId('ab'), false);
  assert.equal(isValidAdminId('bad id!'), false);
  assert.equal(isValidAdminId('../etc/passwd'), false);
});

test('scrypt secret hashing verifies correct secret and rejects wrong secret or bad salt', () => {
  const { salt, hash } = hashSecretScrypt('CoordPass#2026');
  assert.equal(salt.length, 32);
  assert.equal(hash.length, 128);
  assert.equal(verifySecretScrypt('CoordPass#2026', salt, hash), true);
  assert.equal(verifySecretScrypt('WrongPass#2026', salt, hash), false);
  assert.equal(verifySecretScrypt('', salt, hash), false);
  assert.equal(verifySecretScrypt('CoordPass#2026', '00'.repeat(16), hash), false);
});

test('resolveSuperadminPolicy gives strict precedence to environment variables over setup fallback', () => {
  const { salt, hash } = hashSecretScrypt('FallbackPass#99');
  const setupRecord: SuperadminSetupRecord = {
    email: 'setup@gecgodda.ac.in',
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  // Both unconfigured
  assert.deepEqual(resolveSuperadminPolicy({}), {
    configured: false,
    source: 'unconfigured',
    email: null,
  });

  // Setup fallback active when env vars absent
  assert.deepEqual(resolveSuperadminPolicy({ setupRecord }), {
    configured: true,
    source: 'setup',
    email: 'setup@gecgodda.ac.in',
  });

  // Env overrides setup fallback when both set
  assert.deepEqual(
    resolveSuperadminPolicy({
      envEmail: 'Officer@GecGodda.ac.in',
      envPassword: 'EnvStrongPassword!123',
      setupRecord,
    }),
    {
      configured: true,
      source: 'env',
      email: 'officer@gecgodda.ac.in',
    }
  );
});

test('verifySuperadminCredentials enforces email and password verification across env and setup sources', () => {
  const { salt, hash } = hashSecretScrypt('SetupStrong#2026');
  const setupRecord: SuperadminSetupRecord = {
    email: 'lead@gecgodda.ac.in',
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  assert.equal(
    verifySuperadminCredentials({
      email: 'LEAD@GECGODDA.AC.IN',
      password: 'SetupStrong#2026',
      setupRecord,
    }),
    true
  );
  assert.equal(
    verifySuperadminCredentials({
      email: 'lead@gecgodda.ac.in',
      password: 'WrongPassword',
      setupRecord,
    }),
    false
  );

  assert.equal(
    verifySuperadminCredentials({
      email: 'super@gecgodda.ac.in',
      password: 'EnvPassword#1',
      envEmail: 'super@gecgodda.ac.in',
      envPassword: 'EnvPassword#1',
      setupRecord,
    }),
    true
  );
  // Once env vars are configured, old setup credentials must no longer succeed
  assert.equal(
    verifySuperadminCredentials({
      email: 'lead@gecgodda.ac.in',
      password: 'SetupStrong#2026',
      envEmail: 'super@gecgodda.ac.in',
      envPassword: 'EnvPassword#1',
      setupRecord,
    }),
    false
  );
});

test('issuePortalToken and verifyPortalToken separate admin vs superadmin roles and reject tampering or expiry', () => {
  const secret = 'a'.repeat(64);
  const now = 1_700_000_000_000;

  const adminTok = issuePortalToken({
    role: 'admin',
    subject: 'ADMIN-01',
    signingSecret: secret,
    ttlMs: 60_000,
    nowMs: now,
  });

  const superTok = issuePortalToken({
    role: 'superadmin',
    subject: 'super@gecgodda.ac.in',
    signingSecret: secret,
    ttlMs: 60_000,
    nowMs: now,
  });

  const vAdmin = verifyPortalToken({ token: adminTok.token, signingSecret: secret, nowMs: now + 1000 });
  assert.equal(vAdmin.valid, true);
  if (vAdmin.valid) {
    assert.equal(vAdmin.payload.role, 'admin');
    assert.equal(vAdmin.payload.sub, 'ADMIN-01');
  }

  const vSuper = verifyPortalToken({ token: superTok.token, signingSecret: secret, nowMs: now + 1000 });
  assert.equal(vSuper.valid, true);
  if (vSuper.valid) {
    assert.equal(vSuper.payload.role, 'superadmin');
    assert.equal(vSuper.payload.sub, 'super@gecgodda.ac.in');
  }

  // Tampering signature or payload rejected
  const [payloadPart, sigPart] = adminTok.token.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ role: 'superadmin', sub: 'ADMIN-01', iat: now, exp: now + 60_000, jti: '1' })
  ).toString('base64url');
  assert.equal(
    verifyPortalToken({ token: `${forgedPayload}.${sigPart}`, signingSecret: secret, nowMs: now }).valid,
    false
  );
  assert.equal(
    verifyPortalToken({ token: `${payloadPart}.badSig`, signingSecret: secret, nowMs: now }).valid,
    false
  );

  // Expired token rejected
  assert.equal(
    verifyPortalToken({ token: adminTok.token, signingSecret: secret, nowMs: now + 61_000 }).valid,
    false
  );
});

test('authorizeRoleAccess strictly blocks regular admin from superadmin endpoints', () => {
  assert.equal(authorizeRoleAccess(null, ['admin']), 'unauthenticated');
  assert.equal(authorizeRoleAccess(null, ['superadmin']), 'unauthenticated');
  assert.equal(authorizeRoleAccess('admin', ['superadmin']), 'forbidden');
  assert.equal(authorizeRoleAccess('admin', ['admin', 'superadmin']), 'ok');
  assert.equal(authorizeRoleAccess('superadmin', ['superadmin']), 'ok');
  assert.equal(authorizeRoleAccess('superadmin', ['admin', 'superadmin']), 'ok');
});

test('toPublicAdminSummary strips password salt and hash fields cleanly', () => {
  const rec: AdminAccountRecord = {
    id: 'adm_1',
    adminId: 'COORD-01',
    displayName: 'Unit Coordinator',
    passcodeSalt: 'secret-salt',
    passcodeHash: 'secret-hash',
    disabled: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: null,
  };
  const summary = toPublicAdminSummary(rec) as unknown as Record<string, unknown>;
  assert.equal(summary.adminId, 'COORD-01');
  assert.equal('passcodeSalt' in summary, false);
  assert.equal('passcodeHash' in summary, false);
});

test('isSameOriginSafe, isValidEmail, timingSafeStringEqual, and resolveSafeUploadFilename work securely', () => {
  assert.equal(isValidEmail('nss@gecgodda.ac.in'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(normalizeEmail(' NSS@GecGodda.AC.IN '), 'nss@gecgodda.ac.in');
  assert.equal(timingSafeStringEqual('abc', 'abc'), true);
  assert.equal(timingSafeStringEqual('abc', 'abd'), false);

  assert.equal(isSameOriginSafe('https://example.com', 'example.com'), true);
  assert.equal(isSameOriginSafe('https://evil.com', 'example.com'), false);
  assert.equal(
    isSameOriginSafe(
      'https://ais-dev-preview.asia-southeast1.run.app',
      'localhost:3000',
      'ais-dev-preview.asia-southeast1.run.app'
    ),
    true
  );
  assert.equal(
    isSameOriginSafe(
      'https://ais-dev-preview.asia-southeast1.run.app',
      '127.0.0.1:3000',
      undefined,
      'https://ais-dev-preview.asia-southeast1.run.app'
    ),
    true
  );
  assert.equal(
    isSameOriginSafe(
      'https://evil.com',
      'localhost:3000',
      'ais-dev-preview.asia-southeast1.run.app',
      'https://ais-dev-preview.asia-southeast1.run.app'
    ),
    false
  );
  assert.equal(isSameOriginSafe(undefined, 'example.com'), true);

  assert.match(resolveSafeUploadFilename('image/jpeg') || '', /^nss_\d+_[a-f0-9]+\.jpg$/);
  assert.match(resolveSafeUploadFilename('application/pdf') || '', /^nss_\d+_[a-f0-9]+\.pdf$/);
  assert.equal(resolveSafeUploadFilename('text/html'), null);
  assert.equal(resolveSafeUploadFilename('image/svg+xml'), null);
});

test('admin permission definitions cover all 10 modules and resolve global + per-admin overrides cleanly', () => {
  assert.equal(ADMIN_PERMISSION_DEFINITIONS.length, 10);
  const defaults = normalizeAdminPermissionMap(null);
  assert.deepEqual(defaults, DEFAULT_ADMIN_PERMISSIONS);

  const global = normalizeAdminPermissionMap({
    notices: false,
    gallery: false,
    merchandise: true,
    unknownKey: false,
  });
  assert.equal(global.notices, false);
  assert.equal(global.gallery, false);
  assert.equal(global.merchandise, true);
  assert.equal(global.hero_banner, true);

  const overrides = normalizeAdminPermissionOverrides({
    gallery: true,
    volunteers_hours: false,
    bogus: false,
  });
  assert.deepEqual(overrides, { gallery: true, volunteers_hours: false });

  const effective = resolveEffectiveAdminPermissions(global, overrides);
  assert.equal(effective.notices, false);
  assert.equal(effective.gallery, true);
  assert.equal(effective.volunteers_hours, false);
  assert.equal(effective.certificates, true);
});

test('collection and siteContent permission resolvers block disabled fields and allow permitted fields', () => {
  assert.equal(resolvePermissionKeyForCollection('notices'), 'notices');
  assert.equal(resolvePermissionKeyForCollection('galleryAlbums'), 'gallery');
  assert.equal(resolvePermissionKeyForCollection('activities'), 'activities_events');
  assert.equal(resolvePermissionKeyForCollection('volunteers'), 'volunteers_hours');
  assert.equal(resolvePermissionKeyForCollection('certificates'), 'certificates');
  assert.equal(resolvePermissionKeyForCollection('merchandiseProducts'), 'merchandise');
  assert.equal(resolvePermissionKeyForCollection('bloodDonors'), 'support_contact');
  assert.equal(resolvePermissionKeyForCollection('achievements'), 'objectives');
  assert.equal(resolvePermissionKeyForCollection('admins'), null);

  assert.equal(resolvePermissionKeyForSiteContentDoc('heroSlides'), 'hero_banner');
  assert.equal(resolvePermissionKeyForSiteContentDoc('legal'), 'footer_navigation');
  assert.equal(resolvePermissionKeyForSiteContentDoc('settings'), 'composite_settings');
  assert.equal(resolvePermissionKeyForSiteContentDoc('contactInfo'), 'composite_contactInfo');

  const permsOnlyNotices = {
    ...DEFAULT_ADMIN_PERMISSIONS,
    hero_banner: false,
    objectives: false,
    notices: true,
  };
  assert.equal(
    findBlockedPermissionForSettingsUpdate(
      { heroTitle: 'Old', announcementText: 'A' },
      { heroTitle: 'Old', announcementText: 'Updated Announcement' },
      permsOnlyNotices
    ),
    null
  );
  assert.equal(
    findBlockedPermissionForSettingsUpdate(
      { heroTitle: 'Old', announcementText: 'A' },
      { heroTitle: 'Changed Hero Title', announcementText: 'Updated Announcement' },
      permsOnlyNotices
    ),
    'hero_banner'
  );

  const permsOnlySupport = {
    ...DEFAULT_ADMIN_PERMISSIONS,
    support_contact: true,
    footer_navigation: false,
  };
  assert.equal(
    findBlockedPermissionForContactInfoUpdate(
      { officialEmail: 'old@gecgodda.ac.in', socialLinks: { instagram: 'https://ig.com/a' } },
      { officialEmail: 'new@gecgodda.ac.in', socialLinks: { instagram: 'https://ig.com/a' } },
      permsOnlySupport
    ),
    null
  );
  assert.equal(
    findBlockedPermissionForContactInfoUpdate(
      { officialEmail: 'old@gecgodda.ac.in', socialLinks: { instagram: 'https://ig.com/a' } },
      { officialEmail: 'old@gecgodda.ac.in', socialLinks: { instagram: 'https://ig.com/hacked' } },
      permsOnlySupport
    ),
    'footer_navigation'
  );
});

test('resolveStatelessSigningSecret derives deterministic HMAC keys from SESSION_SECRET or SUPERADMIN_PASSWORD and preserves admin claims', () => {
  assert.equal(resolveStatelessSigningSecret({}), null);

  const fromSessionA = resolveStatelessSigningSecret({
    sessionSecret: 'my-vercel-session-secret',
    superadminPassword: 'ignored-when-session-secret-set',
  });
  const fromSessionB = resolveStatelessSigningSecret({
    sessionSecret: 'my-vercel-session-secret',
  });
  assert.ok(fromSessionA && fromSessionA.length === 64);
  assert.equal(fromSessionA, fromSessionB);

  const fromPassA = resolveStatelessSigningSecret({
    superadminPassword: 'StrongSuperPassword!1',
    superadminEmail: 'Super@GecGodda.ac.in',
    projectId: 'proj-1',
  });
  const fromPassB = resolveStatelessSigningSecret({
    superadminPassword: 'StrongSuperPassword!1',
    superadminEmail: 'super@gecgodda.ac.in',
    projectId: 'proj-1',
  });
  assert.ok(fromPassA && fromPassA.length === 64);
  assert.equal(fromPassA, fromPassB);
  assert.notEqual(fromPassA, fromSessionA);

  const issued = issuePortalToken({
    role: 'admin',
    subject: 'adm_123',
    signingSecret: fromPassA!,
    adminId: 'COORD-01',
    displayName: 'Unit Admin',
    permissions: { ...DEFAULT_ADMIN_PERMISSIONS, notices: false },
  });
  const verified = verifyPortalToken({ token: issued.token, signingSecret: fromPassB! });
  assert.equal(verified.valid, true);
  if (verified.valid) {
    assert.equal(verified.payload.adminId, 'COORD-01');
    assert.equal(verified.payload.displayName, 'Unit Admin');
    assert.equal(verified.payload.permissions?.notices, false);
    assert.equal(verified.payload.permissions?.gallery, true);
  }
});

