import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  createServerApp,
  clearLiveAdminAccessCache,
  type FirestoreAdminAccessProfile,
  type VerifiedFirebaseIdToken,
} from '../../server.ts';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  resolvePermissionKeyForCollection,
  resolvePermissionKeyForSiteContentDoc,
  type AdminPermissionMap,
} from './adminPermissions.ts';
import { PORTAL_SESSION_COOKIE_NAME } from './rbacAuth.ts';

interface LiveProfileState {
  profileFetchCount: number;
  authorized: boolean;
  disabled: boolean;
  uid: string;
  adminId: string;
  displayName: string;
  permissions: AdminPermissionMap;
  error?: string;
}

async function startTestServer(state: LiveProfileState) {
  process.env.SUPERADMIN_EMAIL = process.env.SUPERADMIN_EMAIL || 'superadmin@gecgodda.ac.in';
  process.env.SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || 'SuperStrongTestPass#2026';
  process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret-0123456789abcdef';

  clearLiveAdminAccessCache();

  const verifyFirebaseIdTokenFn = async (idToken: string): Promise<VerifiedFirebaseIdToken> => {
    if (idToken === 'valid-admin-firebase-token-0123456789') {
      return {
        uid: state.uid,
        sub: state.uid,
        email: 'admin01@admins.nssgecgodda.internal',
        email_verified: false,
      };
    }
    if (idToken === 'mismatched-uid-firebase-token-0123456789') {
      return {
        uid: 'other_attacker_uid_999',
        sub: 'other_attacker_uid_999',
        email: 'attacker@admins.nssgecgodda.internal',
        email_verified: false,
      };
    }
    throw new Error('Invalid Firebase ID token.');
  };

  const fetchFirestoreAdminProfileFn = async (params: {
    uid: string;
    email?: string;
    idToken: string;
    requestedAdminId?: string;
  }): Promise<FirestoreAdminAccessProfile> => {
    state.profileFetchCount += 1;
    if (params.uid !== state.uid || !state.authorized) {
      return {
        authorized: false,
        disabled: state.disabled,
        role: 'admin',
        adminId: state.adminId,
        displayName: state.displayName,
        effectivePermissions: { ...state.permissions },
        error: state.error || (state.disabled ? 'Account disabled.' : 'Admin record deleted or revoked.'),
      };
    }
    return {
      authorized: true,
      disabled: false,
      role: 'admin',
      adminId: state.adminId,
      displayName: state.displayName,
      effectivePermissions: { ...state.permissions },
    };
  };

  const app = await createServerApp({
    includeFrontend: false,
    verifyFirebaseIdTokenFn,
    fetchFirestoreAdminProfileFn,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

test('Live backend Admin enforcement blocks disabled/revoked accounts, module bypasses, missing ID tokens, and legacy routes', async () => {
  const state: LiveProfileState = {
    profileFetchCount: 0,
    authorized: true,
    disabled: false,
    uid: 'uid_admin_01',
    adminId: 'NSS-ADM-01',
    displayName: 'Unit Admin 01',
    permissions: {
      ...DEFAULT_ADMIN_PERMISSIONS,
      notices: true,
      volunteers_hours: true,
      hero_banner: true,
    },
  };

  const srv = await startTestServer(state);
  try {
    // 1. Admin logs in cleanly with verified Firebase ID token
    const loginResp = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({
        firebaseIdToken: 'valid-admin-firebase-token-0123456789',
        adminId: 'NSS-ADM-01',
      }),
    });
    assert.equal(loginResp.status, 200);
    const loginBody = (await loginResp.json()) as {
      authenticated: boolean;
      role: string;
      token: string;
      permissions: AdminPermissionMap;
    };
    assert.equal(loginBody.authenticated, true);
    assert.equal(loginBody.role, 'admin');
    const adminToken = loginBody.token;
    assert.ok(adminToken.length > 20);

    // 2. Missing X-Firebase-ID-Token on protected Admin endpoint returns 401 and clears cookie
    const noIdTokenResp = await fetch(`${srv.baseUrl}/api/admin/cms/overview`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-NSS-Portal': '1',
      },
    });
    assert.equal(noIdTokenResp.status, 401);
    const clearedSetCookie = noIdTokenResp.headers.get('set-cookie') || '';
    assert.ok(clearedSetCookie.includes(`${PORTAL_SESSION_COOKIE_NAME}=;`) && clearedSetCookie.includes('Max-Age=0'));

    // 3. Mismatched Firebase UID token returns 401
    const mismatchResp = await fetch(`${srv.baseUrl}/api/admin/cms/site-content/heroSlides`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'mismatched-uid-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({ data: { slides: [] } }),
    });
    assert.equal(mismatchResp.status, 401);

    // 4. Permitted module mutation succeeds & GET overview uses short cache for read efficiency
    state.profileFetchCount = 0;
    const overview1 = await fetch(`${srv.baseUrl}/api/admin/cms/overview`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
    });
    assert.equal(overview1.status, 200);
    const overview2 = await fetch(`${srv.baseUrl}/api/admin/cms/overview`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
    });
    assert.equal(overview2.status, 200);
    assert.equal(state.profileFetchCount, 1);

    // 5. Superadmin flips live Firestore permissions -> Admin still holds old 8-hour HMAC token
    //    claiming notices=true & volunteers_hours=true, but mutations MUST bypass cache & reject 403!
    state.permissions = {
      ...DEFAULT_ADMIN_PERMISSIONS,
      notices: false,
      volunteers_hours: false,
      hero_banner: true,
    };

    const blockedNoticeCreate = await fetch(`${srv.baseUrl}/api/admin/cms/notices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({ title: 'Bypass Attempt' }),
    });
    assert.equal(blockedNoticeCreate.status, 403);

    const blockedAnnouncementEdit = await fetch(`${srv.baseUrl}/api/admin/cms/site-content/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({ data: { announcementText: 'Unauthorized announcement' } }),
    });
    assert.equal(blockedAnnouncementEdit.status, 403);

    const blockedHoursCreate = await fetch(`${srv.baseUrl}/api/coordinator/hours/entry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({
        volunteerId: 'NSS-GECG-001',
        name: 'Test Volunteer',
        eventName: 'Tree Plantation',
        date: '2026-08-15',
        hours: 4,
      }),
    });
    assert.equal(blockedHoursCreate.status, 403);

    // Re-enabling volunteers_hours still blocks serviceHoursRules (Superadmin-only)
    state.permissions.volunteers_hours = true;
    const blockedRulesEdit = await fetch(`${srv.baseUrl}/api/admin/cms/site-content/serviceHoursRules`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({ data: { maxHoursPerEvent: 999 } }),
    });
    assert.equal(blockedRulesEdit.status, 403);

    // Allowed module (hero_banner=true) succeeds
    const allowedHeroEdit = await fetch(`${srv.baseUrl}/api/admin/cms/site-content/heroSlides`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({ data: { items: [] } }),
    });
    assert.equal(allowedHeroEdit.status, 200);

    // 6. Disabling Admin in Firestore immediately rejects permissions, mutations, analytics, & session
    state.authorized = false;
    state.disabled = true;

    const disabledPermResp = await fetch(`${srv.baseUrl}/api/admin/permissions`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
    });
    assert.equal(disabledPermResp.status, 403);

    const disabledMutationResp = await fetch(`${srv.baseUrl}/api/admin/cms/site-content/heroSlides`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({ data: { items: [] } }),
    });
    assert.equal(disabledMutationResp.status, 403);

    clearLiveAdminAccessCache();
    const disabledAnalyticsResp = await fetch(`${srv.baseUrl}/api/analytics/admin-details`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
    });
    assert.equal(disabledAnalyticsResp.status, 403);

    const disabledSessionResp = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
      },
    });
    assert.equal(disabledSessionResp.status, 200);
    const disabledSessionJson = (await disabledSessionResp.json()) as { authenticated: boolean };
    assert.equal(disabledSessionJson.authenticated, false);
    assert.ok((disabledSessionResp.headers.get('set-cookie') || '').includes('Max-Age=0'));

    // 7. Deleted Admin account (authorized=false, disabled=false) is also rejected immediately
    state.disabled = false;
    const deletedAccountResp = await fetch(`${srv.baseUrl}/api/admin/permissions`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
        'X-NSS-Portal': '1',
      },
    });
    assert.equal(deletedAccountResp.status, 403);

    // 8. Admin cannot access Superadmin endpoints
    state.authorized = true;
    state.disabled = false;
    const superOverviewAsAdmin = await fetch(`${srv.baseUrl}/api/superadmin/cms/overview`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'X-Firebase-ID-Token': 'valid-admin-firebase-token-0123456789',
      },
    });
    assert.equal(superOverviewAsAdmin.status, 403);

    // 9. Superadmin authenticates and legacy /api/superadmin/admins* & /api/superadmin/permissions return 404
    const superLoginResp = await fetch(`${srv.baseUrl}/api/superadmin/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({
        email: process.env.SUPERADMIN_EMAIL,
        password: process.env.SUPERADMIN_PASSWORD,
      }),
    });
    assert.equal(superLoginResp.status, 200);
    const superLoginBody = (await superLoginResp.json()) as { token: string };
    const superToken = superLoginBody.token;

    const legacyRoutes = [
      { method: 'GET', url: '/api/superadmin/admins' },
      { method: 'POST', url: '/api/superadmin/admins' },
      { method: 'PUT', url: '/api/superadmin/admins/adm_1' },
      { method: 'DELETE', url: '/api/superadmin/admins/adm_1' },
      { method: 'GET', url: '/api/superadmin/permissions' },
      { method: 'PUT', url: '/api/superadmin/permissions' },
    ];
    for (const r of legacyRoutes) {
      const legacyResp = await fetch(`${srv.baseUrl}${r.url}`, {
        method: r.method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superToken}`,
          'X-NSS-Portal': '1',
        },
        body: r.method === 'POST' || r.method === 'PUT' ? JSON.stringify({}) : undefined,
      });
      assert.equal(legacyResp.status, 404, `Expected 404 on removed legacy route ${r.method} ${r.url}`);
    }

    // Superadmin can still edit serviceHoursRules and fetch overview
    const superRulesResp = await fetch(`${srv.baseUrl}/api/admin/cms/site-content/serviceHoursRules`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
        'X-NSS-Portal': '1',
      },
      body: JSON.stringify({ data: { defaultEventHours: 4, maxHoursPerEvent: 8 } }),
    });
    assert.equal(superRulesResp.status, 200);
  } finally {
    await srv.close();
  }
});

test('firestore.rules enforces module-level helpers, disabled-admin lockout, serviceHoursRules lock, and retiredAdminAuthRefs lock', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  // Core helper guarantees
  assert.ok(rulesText.includes('function isModuleEnabledForCurrentAdmin(moduleKey)'));
  assert.ok(rulesText.includes('function isStaffWithModule(moduleKey)'));
  assert.ok(rulesText.includes('function isAdminWithModule(moduleKey)'));
  assert.ok(rulesText.includes('.data.disabled != true'));
  assert.ok(rulesText.includes("match /retiredAdminAuthRefs/{refUid}"));
  assert.ok(rulesText.includes("allow get: if isValidId(userId) && (isOwnerUid(userId) || isSuperAdmin());"));
  assert.ok(rulesText.includes("docId == 'serviceHoursRules' ? isSuperAdmin()"));

  // Check every operational collection has matching module check in firestore.rules
  const collectionsToVerify = [
    'activities',
    'events',
    'attendance',
    'eventRegistrations',
    'notices',
    'latestUpdates',
    'galleryAlbums',
    'galleryItems',
    'merchandiseProducts',
    'merchandiseOrders',
    'merchandiseOrderTrackers',
    'volunteers',
    'hourAuditLogs',
    'publicVolunteerHours',
    'certificates',
    'certificateVerifications',
    'certificateTemplates',
    'bloodDonors',
    'contactMessages',
    'teamMembers',
    'blogPosts',
    'faqs',
    'achievements',
  ];

  for (const col of collectionsToVerify) {
    const expectedPerm = resolvePermissionKeyForCollection(col);
    assert.ok(expectedPerm, `Expected permission key for collection ${col}`);
    const matchStart = rulesText.indexOf(`match /${col}/`);
    assert.ok(matchStart !== -1, `Missing match block for /${col}/ in firestore.rules`);
    const nextMatch = rulesText.indexOf('\n    match /', matchStart + 10);
    const block = rulesText.slice(matchStart, nextMatch === -1 ? rulesText.length : nextMatch);
    assert.ok(
      block.includes(`isStaffWithModule('${expectedPerm}')`) ||
        block.includes(`isAdminWithModule('${expectedPerm}')`),
      `Collection /${col}/ must enforce module '${expectedPerm}' in firestore.rules`
    );
  }

  // Verify composite & direct siteContent permission keys in rules
  assert.equal(resolvePermissionKeyForSiteContentDoc('serviceHoursRules'), null);
  assert.ok(rulesText.includes("docId == 'heroSlides' ? isStaffWithModule('hero_banner')"));
  assert.ok(rulesText.includes("docId == 'storeSettings' ? isStaffWithModule('merchandise')"));
  assert.ok(rulesText.includes("docId == 'legal' ? isStaffWithModule('footer_navigation')"));
  assert.ok(rulesText.includes("docId == 'settings' ? canCreateSiteSettings(dataMap)"));
  assert.ok(rulesText.includes("docId == 'contactInfo' ? canCreateSiteContactInfo(dataMap)"));
});
