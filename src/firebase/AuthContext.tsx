import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getIdTokenResult,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './config';
import { claimInitialSuperAdminAtomic, getInitialSetupLockStatus } from './services';
import { setFirebaseIdTokenProvider } from '../utils/portalApi';
import type { UserRole } from '../types/nss';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout

export interface BackendSessionVerification {
  verified: boolean;
  uid: string;
  email: string;
  emailVerified: boolean;
  customClaimsRole: string | null;
  projectId: string;
}

interface AuthContextValue {
  user: User | null;
  role: UserRole | null;
  customClaimsRole: UserRole | null;
  emailVerified: boolean;
  initialSetupLocked: boolean;
  loading: boolean;
  authError: string | null;
  sessionNotice: string | null;
  isStaff: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<User>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadCurrentUser: () => Promise<boolean>;
  claimInitialSuperAdmin: (setupKey?: string) => Promise<void>;
  verifyBackendSession: () => Promise<BackendSessionVerification>;
  refreshAuthSession: () => Promise<void>;
  logout: (reason?: string) => Promise<void>;
  clearSessionNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isElevatedRole(val: unknown): val is 'super_admin' | 'admin' | 'programme_officer' {
  return val === 'super_admin' || val === 'admin' || val === 'programme_officer';
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please verify your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact the unit Super Admin.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts from this session. Please wait a few minutes or reset your password.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in with your password instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with uppercase, lowercase, and numbers.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication. Enable the Email/Password provider in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection and retry.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

async function preflightSecurityGateway(action: 'admin_login' | 'admin_password_reset'): Promise<void> {
  try {
    const res = await fetch('/api/security/check-submission', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Too many requests. Please try again later.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Too many requests')) {
      throw err;
    }
    // Fail gracefully only if static preview lacks backend API
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [customClaimsRole, setCustomClaimsRole] = useState<UserRole | null>(null);
  const [initialSetupLocked, setInitialSetupLocked] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const resolveUserSession = useCallback(async (firebaseUser: User | null) => {
    setLoading(true);
    setAuthError(null);
    try {
      const lockStatus = await getInitialSetupLockStatus();
      setInitialSetupLocked(lockStatus.initialized);

      if (!firebaseUser) {
        setUser(null);
        setRole(null);
        setCustomClaimsRole(null);
        return;
      }

      setUser(firebaseUser);
      setSessionNotice(null);

      if (!firebaseUser.emailVerified) {
        // Synthetic Admin ID accounts (@admins.nssgecgodda.internal) do not have verified public inboxes;
        // check trusted Superadmin-assigned `admins/{uid}` + active `adminAccounts/{uid}` records.
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          if (adminSnap.exists() && adminSnap.data().role === 'admin') {
            const accountSnap = await getDoc(doc(db, 'adminAccounts', firebaseUser.uid));
            if (accountSnap.exists() && accountSnap.data().disabled !== true) {
              setRole('admin');
              setCustomClaimsRole(null);
              return;
            }
          }
        } catch {
          // Denied or unprivileged unverified user falls through to forced sign-out below
        }
        // Only hold signed-in unverified session cleanly if this is an internal Admin alias whose access was revoked/deleted
        const emailLower = (firebaseUser.email || '').toLowerCase();
        if (emailLower.endsWith('@admins.nssgecgodda.internal')) {
          await signOut(auth).catch(() => undefined);
          setUser(null);
          setRole(null);
          setCustomClaimsRole(null);
          setSessionNotice('This Admin credential is disabled or deleted and has been signed out.');
          return;
        }
        setRole(null);
        setCustomClaimsRole(null);
        return;
      }

      let resolvedClaimsRole: UserRole | null = null;
      try {
        const tokenRes = await getIdTokenResult(firebaseUser);
        if (isElevatedRole(tokenRes.claims.role) || tokenRes.claims.role === 'volunteer') {
          resolvedClaimsRole = tokenRes.claims.role as UserRole;
        }
      } catch {
        // Claims inspection unavailable
      }
      setCustomClaimsRole(resolvedClaimsRole);

      let resolvedRole: UserRole = 'volunteer';
      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (adminSnap.exists()) {
          const adminData = adminSnap.data();
          if (isElevatedRole(adminData.role)) {
            resolvedRole = adminData.role;
          }
        } else if (isElevatedRole(resolvedClaimsRole)) {
          resolvedRole = resolvedClaimsRole;
        }
      } catch {
        // Non-admins only inspect their own admins/{uid} doc; default to volunteer
        if (isElevatedRole(resolvedClaimsRole)) {
          resolvedRole = resolvedClaimsRole;
        }
      }

      // Sync standard user record safely (always starts as 'volunteer' unless provisioned via backend)
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email ?? '',
            displayName: firebaseUser.displayName || 'NSS Member',
            photoURL: firebaseUser.photoURL ?? '',
            role: resolvedRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
      }

      setRole(resolvedRole);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication initialization error');
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async (reason?: string) => {
    try {
      await signOut(auth);
    } finally {
      setUser(null);
      setRole(null);
      setCustomClaimsRole(null);
      setAuthError(null);
      if (typeof reason === 'string' && reason.length > 0) {
        setSessionNotice(reason);
      }
      try {
        sessionStorage.removeItem('nss_portal_session_ts');
      } catch {
        // Ignore storage unavailable errors
      }
    }
  }, []);

  useEffect(() => {
    setFirebaseIdTokenProvider(async () => {
      if (!auth.currentUser) return null;
      return auth.currentUser.getIdToken();
    });
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void resolveUserSession(firebaseUser);
    });
    return () => {
      setFirebaseIdTokenProvider(null);
      unsubscribe();
    };
  }, [resolveUserSession]);

  // Idle session inactivity guard for signed-in portals
  useEffect(() => {
    if (!user) {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }

    let lastReset = 0;
    const resetIdleTimer = () => {
      const now = Date.now();
      if (now - lastReset < 10_000) return;
      lastReset = now;
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        void logout('Your session expired after 30 minutes of inactivity. Please sign in again.');
      }, IDLE_TIMEOUT_MS);
    };

    resetIdleTimer();
    const events: (keyof WindowEventMap)[] = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));

    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [user, logout]);

  const signInWithGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    setSessionNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return null;
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<User> => {
    setAuthError(null);
    setSessionNotice(null);
    await preflightSecurityGateway('admin_login');
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return cred.user;
    } catch (err) {
      const friendly = mapFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const registerWithEmail = async (
    email: string,
    password: string,
    displayName: string
  ): Promise<User> => {
    setAuthError(null);
    setSessionNotice(null);
    await preflightSecurityGateway('admin_login');
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      await sendEmailVerification(cred.user);
      await resolveUserSession(cred.user);
      return cred.user;
    } catch (err) {
      const friendly = mapFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    setAuthError(null);
    await preflightSecurityGateway('admin_password_reset');
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code || '')
          : '';
      // Avoid enumerating accounts on auth/user-not-found, but surface config/rate errors
      if (code === 'auth/user-not-found') {
        return;
      }
      const friendly = mapFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const resendVerificationEmail = async (): Promise<void> => {
    if (!auth.currentUser) {
      throw new Error('No active user session found.');
    }
    await sendEmailVerification(auth.currentUser);
  };

  const reloadCurrentUser = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    await resolveUserSession(auth.currentUser);
    return Boolean(auth.currentUser.emailVerified);
  };

  const claimInitialSuperAdmin = async (setupKey?: string): Promise<void> => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Sign in with Firebase Authentication before claiming Super Admin.');
    }
    await reload(current);
    const idToken = await current.getIdToken(true);

    const authRes = await fetch('/api/admin/authorize-bootstrap', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ setupKey: setupKey?.trim() || '' }),
    });
    const authPayload = (await authRes.json().catch(() => ({}))) as {
      authorized?: boolean;
      error?: string;
    };
    if (!authRes.ok || !authPayload.authorized) {
      throw new Error(
        authPayload.error ||
          `Initial Super Admin authorization denied. Ensure you signed in with ${BOOTSTRAP_SUPER_ADMIN_EMAIL} and verified your email.`
      );
    }

    await claimInitialSuperAdminAtomic({
      uid: current.uid,
      email: current.email || BOOTSTRAP_SUPER_ADMIN_EMAIL,
      displayName: current.displayName || 'NSS Super Admin',
      photoURL: current.photoURL || '',
    });

    await resolveUserSession(current);
  };

  const verifyBackendSession = async (): Promise<BackendSessionVerification> => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('No active Firebase session.');
    }
    const idToken = await current.getIdToken(true);
    const res = await fetch('/api/admin/verify-session', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const payload = (await res.json().catch(() => ({}))) as BackendSessionVerification & {
      error?: string;
    };
    if (!res.ok || !payload.verified) {
      throw new Error(payload.error || 'Backend ID token verification failed.');
    }
    return payload;
  };

  const refreshAuthSession = async () => {
    await resolveUserSession(auth.currentUser);
  };

  const emailVerified = Boolean(user?.emailVerified);
  const isSuperAdmin = emailVerified && role === 'super_admin';
  const isAdmin =
    role === 'admin' || (emailVerified && role === 'super_admin');
  const isStaff =
    role === 'admin' ||
    (emailVerified && (role === 'super_admin' || role === 'programme_officer'));

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        customClaimsRole,
        emailVerified,
        initialSetupLocked,
        loading,
        authError,
        sessionNotice,
        isStaff,
        isAdmin,
        isSuperAdmin,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        reloadCurrentUser,
        claimInitialSuperAdmin,
        verifyBackendSession,
        refreshAuthSession,
        logout,
        clearSessionNotice: () => setSessionNotice(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
