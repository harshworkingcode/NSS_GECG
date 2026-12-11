import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  normalizeAdminPermissionMap,
  normalizeAdminPermissionOverrides,
  type AdminPermissionMap,
  type AdminPermissionOverrides,
} from '../utils/adminPermissions';
import {
  isValidAdminId,
  normalizeAdminId,
  type PublicAdminAccountSummary,
} from '../utils/rbacAuth';
import { auth, db, handleFirestoreError, OperationType } from './config';

export interface FirestoreAdminAccountRecord extends PublicAdminAccountSummary {
  uid: string;
  authEmail: string;
  createdByUid: string;
}

export interface AdminDirectoryLookupResult {
  adminId: string;
  uid: string;
  authEmail: string;
  disabled: boolean;
}

const ADMIN_ALIAS_DOMAIN = 'admins.nssgecgodda.internal';

function timestampToIso(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return '';
}

function buildAdminAuthEmail(adminId: string): string {
  const safeSlug = normalizeAdminId(adminId)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  const entropy = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `adm_${safeSlug}_${ts}_${entropy}@${ADMIN_ALIAS_DOMAIN}`.slice(0, 155);
}

export function extractFriendlyFirebaseError(err: unknown): string {
  if (!err) return 'Unexpected Firebase error occurred.';
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is disabled in Firebase Authentication. Enable "Email/Password" in Firebase Console -> Authentication -> Sign-in method, then try again.';
  }
  if (code === 'auth/weak-password') {
    return 'Admin Passcode is too weak. Enter at least 6 characters.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Auth credential alias collision occurred. Please retry saving.';
  }
  if (
    code === 'auth/wrong-password' ||
    code === 'auth/invalid-credential' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid Admin ID, account disabled, or wrong passcode.';
  }
  if (code === 'auth/user-disabled') {
    return 'This Admin account has been disabled.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Wait a few minutes before retrying.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while reaching Firebase. Check your internet connection and retry.';
  }

  const rawMsg = err instanceof Error ? err.message : String(err);
  if (rawMsg.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMsg) as { error?: string; path?: string };
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('missing or insufficient permissions')) {
          return `Firestore permission denied (${parsed.path || 'admin resource'}). Verify your Superadmin Google account is signed in and authorized.`;
        }
        return parsed.error;
      }
    } catch {
      // Fall through to raw message
    }
  }
  return rawMsg || 'Operation failed.';
}

async function createProvisionedAuthCredential(params: {
  authEmail: string;
  passcode: string;
}): Promise<{
  uid: string;
  finalizeCleanup: () => Promise<void>;
  rollbackAndCleanup: () => Promise<void>;
}> {
  const secondaryName = `nssAdminProv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const secondaryApp: FirebaseApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = initializeAuth(secondaryApp, {
    persistence: inMemoryPersistence,
  });

  let credUser: User | null = null;
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      params.authEmail,
      params.passcode
    );
    credUser = cred.user;
    const uid = cred.user.uid;
    let cleaned = false;

    const finalizeCleanup = async () => {
      if (cleaned) return;
      cleaned = true;
      await signOut(secondaryAuth).catch(() => undefined);
      await deleteApp(secondaryApp).catch(() => undefined);
    };

    const rollbackAndCleanup = async () => {
      if (cleaned) return;
      cleaned = true;
      try {
        if (credUser) {
          await deleteUser(credUser).catch(() => undefined);
        }
      } finally {
        await signOut(secondaryAuth).catch(() => undefined);
        await deleteApp(secondaryApp).catch(() => undefined);
      }
    };

    return { uid, finalizeCleanup, rollbackAndCleanup };
  } catch (err) {
    await signOut(secondaryAuth).catch(() => undefined);
    await deleteApp(secondaryApp).catch(() => undefined);
    throw err;
  }
}

export async function listAdminAccountsFromFirestore(): Promise<FirestoreAdminAccountRecord[]> {
  try {
    const q = query(
      collection(db, 'adminAccounts'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        uid: String(data.uid || docSnap.id),
        adminId: normalizeAdminId(String(data.adminId || '')),
        authEmail: String(data.authEmail || ''),
        displayName: String(data.displayName || ''),
        disabled: Boolean(data.disabled),
        permissionOverrides: normalizeAdminPermissionOverrides(data.permissionOverrides),
        createdByUid: String(data.createdByUid || ''),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
        lastLoginAt: typeof data.lastLoginAt === 'string' && data.lastLoginAt ? data.lastLoginAt : null,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'adminAccounts');
  }
}

export async function getGlobalPermissionsFromFirestore(): Promise<AdminPermissionMap> {
  try {
    const snap = await getDoc(doc(db, 'adminSettings', 'globalPermissions'));
    if (!snap.exists()) {
      return { ...DEFAULT_ADMIN_PERMISSIONS };
    }
    const data = snap.data();
    return normalizeAdminPermissionMap(data.permissions, DEFAULT_ADMIN_PERMISSIONS);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'adminSettings/globalPermissions');
  }
}

export async function saveGlobalPermissionsToFirestore(
  permissions: AdminPermissionMap,
  actorUid: string
): Promise<AdminPermissionMap> {
  const normalized = normalizeAdminPermissionMap(permissions, DEFAULT_ADMIN_PERMISSIONS);
  try {
    await setDoc(doc(db, 'adminSettings', 'globalPermissions'), {
      docKey: 'globalPermissions',
      permissions: normalized,
      updatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    });
    return normalized;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'adminSettings/globalPermissions');
  }
}

export async function createAdminAccountInFirestore(params: {
  adminId: string;
  displayName: string;
  passcode: string;
  actorUid: string;
}): Promise<FirestoreAdminAccountRecord> {
  const adminId = normalizeAdminId(params.adminId);
  const displayName = params.displayName.trim().slice(0, 80);
  const passcode = params.passcode;

  if (!isValidAdminId(adminId)) {
    throw new Error('Admin ID must be 3–40 characters using uppercase letters, numbers, hyphens, or underscores.');
  }
  if (displayName.length < 2) {
    throw new Error('Display Name must be at least 2 characters.');
  }
  if (passcode.length < 6 || passcode.length > 128) {
    throw new Error('Admin Passcode must be between 6 and 128 characters.');
  }

  const dirRef = doc(db, 'adminDirectory', adminId);
  let existingDir;
  try {
    existingDir = await getDoc(dirRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `adminDirectory/${adminId}`);
  }
  if (existingDir.exists()) {
    throw new Error(`Admin ID "${adminId}" already exists.`);
  }

  const authEmail = buildAdminAuthEmail(adminId);
  const provisioned = await createProvisionedAuthCredential({ authEmail, passcode });
  const { uid } = provisioned;

  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);
  batch.set(doc(db, 'admins', uid), {
    uid,
    email: authEmail,
    role: 'admin',
    assignedBy: params.actorUid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'adminAccounts', uid), {
    uid,
    adminId,
    authEmail,
    displayName,
    disabled: false,
    permissionOverrides: {},
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(dirRef, {
    adminId,
    uid,
    authEmail,
    disabled: false,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await provisioned.finalizeCleanup();
  } catch (err) {
    await provisioned.rollbackAndCleanup();
    handleFirestoreError(err, OperationType.WRITE, `adminAccounts/${uid}`);
  }

  return {
    id: uid,
    uid,
    adminId,
    authEmail,
    displayName,
    disabled: false,
    permissionOverrides: {},
    createdByUid: params.actorUid,
    createdAt: nowIso,
    updatedAt: nowIso,
    lastLoginAt: null,
  };
}

export async function updateAdminAccountInFirestore(params: {
  currentAccount: FirestoreAdminAccountRecord;
  nextAdminId?: string;
  nextDisplayName?: string;
  nextPasscode?: string;
  nextDisabled?: boolean;
  nextPermissionOverrides?: AdminPermissionOverrides;
  actorUid: string;
}): Promise<FirestoreAdminAccountRecord> {
  const cur = params.currentAccount;
  const targetAdminId = params.nextAdminId !== undefined ? normalizeAdminId(params.nextAdminId) : cur.adminId;
  const targetDisplayName =
    params.nextDisplayName !== undefined ? params.nextDisplayName.trim().slice(0, 80) : cur.displayName;
  const targetDisabled =
    params.nextDisabled !== undefined ? Boolean(params.nextDisabled) : cur.disabled;
  const targetOverrides =
    params.nextPermissionOverrides !== undefined
      ? normalizeAdminPermissionOverrides(params.nextPermissionOverrides)
      : normalizeAdminPermissionOverrides(cur.permissionOverrides);

  if (!isValidAdminId(targetAdminId)) {
    throw new Error('Admin ID must be 3–40 characters using letters, numbers, hyphens, or underscores.');
  }
  if (targetDisplayName.length < 2) {
    throw new Error('Display Name must be at least 2 characters.');
  }

  const hasPasscodeReset = typeof params.nextPasscode === 'string' && params.nextPasscode.length > 0;
  if (hasPasscodeReset && (params.nextPasscode!.length < 6 || params.nextPasscode!.length > 128)) {
    throw new Error('Admin Passcode must be between 6 and 128 characters.');
  }

  const adminIdChanged = targetAdminId !== cur.adminId;
  if (adminIdChanged) {
    let targetDirSnap;
    try {
      targetDirSnap = await getDoc(doc(db, 'adminDirectory', targetAdminId));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `adminDirectory/${targetAdminId}`);
    }
    if (targetDirSnap.exists()) {
      throw new Error(`Admin ID "${targetAdminId}" already exists.`);
    }
  }

  const nowIso = new Date().toISOString();

  if (hasPasscodeReset) {
    const newAuthEmail = buildAdminAuthEmail(targetAdminId);
    const provisioned = await createProvisionedAuthCredential({
      authEmail: newAuthEmail,
      passcode: params.nextPasscode!,
    });
    const { uid: newUid } = provisioned;

    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', newUid), {
      uid: newUid,
      email: newAuthEmail,
      role: 'admin',
      assignedBy: params.actorUid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'adminAccounts', newUid), {
      uid: newUid,
      adminId: targetAdminId,
      authEmail: newAuthEmail,
      displayName: targetDisplayName,
      disabled: targetDisabled,
      permissionOverrides: targetOverrides,
      createdByUid: cur.createdByUid || params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(cur.lastLoginAt ? { lastLoginAt: cur.lastLoginAt } : {}),
    });
    batch.set(doc(db, 'adminDirectory', targetAdminId), {
      adminId: targetAdminId,
      uid: newUid,
      authEmail: newAuthEmail,
      disabled: targetDisabled,
      updatedAt: serverTimestamp(),
    });
    if (adminIdChanged) {
      batch.delete(doc(db, 'adminDirectory', cur.adminId));
    }
    if (cur.uid && cur.uid !== newUid) {
      batch.delete(doc(db, 'admins', cur.uid));
      batch.delete(doc(db, 'adminAccounts', cur.uid));
      if (cur.authEmail) {
        batch.set(doc(db, 'retiredAdminAuthRefs', cur.uid), {
          uid: cur.uid,
          adminId: cur.adminId,
          authEmail: cur.authEmail,
          reason: 'passcode_reset',
          retiredByUid: params.actorUid,
          retiredAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
      await provisioned.finalizeCleanup();
    } catch (err) {
      await provisioned.rollbackAndCleanup();
      handleFirestoreError(err, OperationType.WRITE, `adminAccounts/${newUid}`);
    }

    return {
      ...cur,
      id: newUid,
      uid: newUid,
      adminId: targetAdminId,
      authEmail: newAuthEmail,
      displayName: targetDisplayName,
      disabled: targetDisabled,
      permissionOverrides: targetOverrides,
      updatedAt: nowIso,
    };
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'adminAccounts', cur.uid), {
    adminId: targetAdminId,
    displayName: targetDisplayName,
    disabled: targetDisabled,
    permissionOverrides: targetOverrides,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'adminDirectory', targetAdminId), {
    adminId: targetAdminId,
    uid: cur.uid,
    authEmail: cur.authEmail,
    disabled: targetDisabled,
    updatedAt: serverTimestamp(),
  });
  if (adminIdChanged) {
    batch.delete(doc(db, 'adminDirectory', cur.adminId));
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `adminAccounts/${cur.uid}`);
  }

  return {
    ...cur,
    adminId: targetAdminId,
    displayName: targetDisplayName,
    disabled: targetDisabled,
    permissionOverrides: targetOverrides,
    updatedAt: nowIso,
  };
}

export async function deleteAdminAccountInFirestore(account: {
  uid: string;
  adminId: string;
  authEmail?: string;
  actorUid?: string;
}): Promise<void> {
  const cleanAdminId = normalizeAdminId(account.adminId);
  const actorUid = account.actorUid || auth.currentUser?.uid || '';
  const batch = writeBatch(db);
  batch.delete(doc(db, 'admins', account.uid));
  batch.delete(doc(db, 'adminAccounts', account.uid));
  batch.delete(doc(db, 'adminDirectory', cleanAdminId));
  if (account.authEmail && actorUid) {
    batch.set(doc(db, 'retiredAdminAuthRefs', account.uid), {
      uid: account.uid,
      adminId: cleanAdminId,
      authEmail: account.authEmail,
      reason: 'deleted',
      retiredByUid: actorUid,
      retiredAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `adminAccounts/${account.uid}`);
  }
}

export async function signInAdminWithDirectoryAndPassword(params: {
  adminId: string;
  passcode: string;
}): Promise<{
  user: User;
  firebaseIdToken: string;
  adminId: string;
  displayName: string;
  globalPermissions: AdminPermissionMap;
  permissionOverrides: AdminPermissionOverrides;
}> {
  const cleanId = normalizeAdminId(params.adminId);
  if (!isValidAdminId(cleanId) || !params.passcode) {
    throw new Error('Enter a valid Admin ID and Admin Passcode.');
  }

  let dirSnap;
  try {
    dirSnap = await getDoc(doc(db, 'adminDirectory', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `adminDirectory/${cleanId}`);
  }

  if (!dirSnap.exists()) {
    throw new Error('Invalid Admin ID, account disabled, or wrong passcode.');
  }

  const dirData = dirSnap.data();
  if (dirData.disabled === true) {
    throw new Error('This Admin account has been disabled by the Superadmin.');
  }

  const authEmail = String(dirData.authEmail || '').trim().toLowerCase();
  if (!authEmail) {
    throw new Error('Invalid Admin ID, account disabled, or wrong passcode.');
  }

  const cred = await signInWithEmailAndPassword(auth, authEmail, params.passcode);
  const signedUser = cred.user;

  let accountSnap;
  let globalPermsSnap;
  try {
    [accountSnap, globalPermsSnap] = await Promise.all([
      getDoc(doc(db, 'adminAccounts', signedUser.uid)),
      getDoc(doc(db, 'adminSettings', 'globalPermissions')).catch(() => null),
    ]);
  } catch (err) {
    await signOut(auth).catch(() => undefined);
    handleFirestoreError(err, OperationType.GET, `adminAccounts/${signedUser.uid}`);
  }

  if (!accountSnap.exists() || accountSnap.data().disabled === true) {
    await signOut(auth).catch(() => undefined);
    throw new Error('Invalid Admin ID, account disabled, or wrong passcode.');
  }

  const accData = accountSnap.data();
  const lastLoginIso = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'adminAccounts', signedUser.uid), {
      lastLoginAt: lastLoginIso,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-fatal if lastLoginAt telemetry update fails
  }

  const firebaseIdToken = await signedUser.getIdToken(true);
  const globalPermissions = globalPermsSnap?.exists()
    ? normalizeAdminPermissionMap(globalPermsSnap.data()?.permissions, DEFAULT_ADMIN_PERMISSIONS)
    : { ...DEFAULT_ADMIN_PERMISSIONS };

  return {
    user: signedUser,
    firebaseIdToken,
    adminId: normalizeAdminId(String(accData.adminId || cleanId)),
    displayName: String(accData.displayName || cleanId),
    globalPermissions,
    permissionOverrides: normalizeAdminPermissionOverrides(accData.permissionOverrides),
  };
}

export async function verifyGoogleAdminMembership(signedUser: User): Promise<{
  firebaseIdToken: string;
  adminId: string;
  displayName: string;
}> {
  let adminSnap;
  let accountSnap;
  try {
    [adminSnap, accountSnap] = await Promise.all([
      getDoc(doc(db, 'admins', signedUser.uid)),
      getDoc(doc(db, 'adminAccounts', signedUser.uid)).catch(() => null),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `admins/${signedUser.uid}`);
  }

  if (!adminSnap.exists()) {
    throw new Error('This Google account does not have an assigned Admin or Superadmin role.');
  }
  const role = String(adminSnap.data().role || '');
  if (role !== 'admin' && role !== 'super_admin') {
    throw new Error('Only Admin or Superadmin accounts can access /admin.');
  }
  if (accountSnap?.exists() && accountSnap.data().disabled === true) {
    throw new Error('This Admin account is currently disabled.');
  }

  const firebaseIdToken = await signedUser.getIdToken(true);
  return {
    firebaseIdToken,
    adminId: accountSnap?.exists()
      ? normalizeAdminId(String(accountSnap.data().adminId || signedUser.email || signedUser.uid))
      : String(signedUser.email || signedUser.uid),
    displayName: accountSnap?.exists()
      ? String(accountSnap.data().displayName || signedUser.displayName || 'Admin')
      : String(signedUser.displayName || signedUser.email || 'Superadmin'),
  };
}

export function subscribeToLiveAdminAccountAndPermissions(params: {
  uid: string;
  onAccountSnapshot: (data: {
    exists: boolean;
    disabled: boolean;
    permissionOverrides: AdminPermissionOverrides;
  }) => void;
  onGlobalPermissionsSnapshot: (perms: AdminPermissionMap) => void;
  onPermissionRevoked: () => void;
}): () => void {
  let latestRole: string | null = null;
  let latestAccountSnap: {
    exists: boolean;
    disabled: boolean;
    permissionOverrides: AdminPermissionOverrides;
  } | null = null;

  const evaluateStatus = () => {
    if (latestRole === null) return;
    if (latestRole !== 'admin' && latestRole !== 'super_admin') {
      params.onPermissionRevoked();
      return;
    }
    if (!latestAccountSnap) return;
    if (latestRole === 'super_admin' && !latestAccountSnap.exists) {
      params.onAccountSnapshot({
        exists: true,
        disabled: false,
        permissionOverrides: {},
      });
      return;
    }
    params.onAccountSnapshot(latestAccountSnap);
  };

  const unsubRole: Unsubscribe = onSnapshot(
    doc(db, 'admins', params.uid),
    (snap) => {
      if (!snap.exists()) {
        latestRole = '';
        params.onPermissionRevoked();
        return;
      }
      latestRole = String(snap.data().role || '');
      evaluateStatus();
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `admins/${params.uid}`);
      } catch {
        params.onPermissionRevoked();
      }
    }
  );

  const unsubAccount: Unsubscribe = onSnapshot(
    doc(db, 'adminAccounts', params.uid),
    (snap) => {
      if (!snap.exists()) {
        latestAccountSnap = {
          exists: false,
          disabled: true,
          permissionOverrides: {},
        };
      } else {
        const data = snap.data();
        latestAccountSnap = {
          exists: true,
          disabled: Boolean(data.disabled),
          permissionOverrides: normalizeAdminPermissionOverrides(data.permissionOverrides),
        };
      }
      evaluateStatus();
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `adminAccounts/${params.uid}`);
      } catch {
        params.onPermissionRevoked();
      }
    }
  );

  const unsubGlobal: Unsubscribe = onSnapshot(
    doc(db, 'adminSettings', 'globalPermissions'),
    (snap) => {
      if (!snap.exists()) {
        params.onGlobalPermissionsSnapshot({ ...DEFAULT_ADMIN_PERMISSIONS });
        return;
      }
      params.onGlobalPermissionsSnapshot(
        normalizeAdminPermissionMap(snap.data().permissions, DEFAULT_ADMIN_PERMISSIONS)
      );
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, 'adminSettings/globalPermissions');
      } catch {
        params.onPermissionRevoked();
      }
    }
  );

  return () => {
    unsubRole();
    unsubAccount();
    unsubGlobal();
  };
}
