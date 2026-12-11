import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../firebase/AuthContext';
import {
  extractFriendlyFirebaseError,
  signInAdminWithDirectoryAndPassword,
  verifyGoogleAdminMembership,
} from '../firebase/adminRbacService';
import {
  type ActivePortalRole,
  portalFetch,
  setInMemoryPortalToken,
} from '../utils/portalApi';
import type { AdminPermissionMap } from '../utils/adminPermissions';

export interface PortalSessionInfo {
  role: ActivePortalRole;
  subject: string;
  displayName: string;
  permissions?: AdminPermissionMap;
  expiresAt?: string;
}

interface PortalLoginModalProps {
  mode: 'admin' | 'superadmin';
  onAuthenticated: (session: PortalSessionInfo) => void;
  onCancel: () => void;
}

interface SuperadminAuthStatus {
  configured: boolean;
  source: 'env' | 'setup' | 'unconfigured';
}

export const PortalLoginModal: React.FC<PortalLoginModalProps> = ({
  mode,
  onAuthenticated,
  onCancel,
}) => {
  const { signInWithGoogle } = useAuth();
  const [adminId, setAdminId] = useState('');
  const [email, setEmail] = useState('');
  const [secret, setSecret] = useState('');
  const [confirmSecret, setConfirmSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  const [checkingPolicy, setCheckingPolicy] = useState(mode === 'superadmin');
  const [superadminPolicy, setSuperadminPolicy] = useState<SuperadminAuthStatus>({
    configured: true,
    source: 'env',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  useEffect(() => {
    if (mode !== 'superadmin') {
      setCheckingPolicy(false);
      return;
    }
    let cancelled = false;
    setCheckingPolicy(true);
    void fetch('/api/superadmin/auth/status', {
      cache: 'no-store',
      credentials: 'same-origin',
    })
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((data: SuperadminAuthStatus | null) => {
        if (!cancelled && data) {
          setSuperadminPolicy(data);
        }
      })
      .catch(() => {
        // Default to standard login form
      })
      .finally(() => {
        if (!cancelled) setCheckingPolicy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const isSetupMode = mode === 'superadmin' && !checkingPolicy && !superadminPolicy.configured;

  const completeAdminSessionExchange = async (params: {
    firebaseIdToken: string;
    adminId: string;
  }) => {
    const res = await portalFetch<{
      authenticated: boolean;
      role: 'admin';
      subject: string;
      displayName: string;
      permissions?: AdminPermissionMap;
      token: string;
      expiresAt: string;
    }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        firebaseIdToken: params.firebaseIdToken,
        adminId: params.adminId,
      }),
    });
    setInMemoryPortalToken(res.token, 'admin');
    setSecret('');
    onAuthenticated({
      role: 'admin',
      subject: res.subject,
      displayName: res.displayName,
      permissions: res.permissions,
      expiresAt: res.expiresAt,
    });
  };

  const handleGoogleAdminSignIn = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const signedUser = await signInWithGoogle();
      if (!signedUser) {
        return;
      }
      const verified = await verifyGoogleAdminMembership(signedUser);
      await completeAdminSessionExchange({
        firebaseIdToken: verified.firebaseIdToken,
        adminId: verified.adminId,
      });
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (mode === 'admin') {
      const cleanedId = adminId.trim().toUpperCase();
      if (!cleanedId || !secret) {
        setError('Enter both your Admin ID and Admin Passcode.');
        return;
      }
      setSubmitting(true);
      try {
        const result = await signInAdminWithDirectoryAndPassword({
          adminId: cleanedId,
          passcode: secret,
        });
        await completeAdminSessionExchange({
          firebaseIdToken: result.firebaseIdToken,
          adminId: result.adminId,
        });
      } catch (err) {
        setError(extractFriendlyFirebaseError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !secret) {
      setError('Enter your Superadmin Email and Password.');
      return;
    }

    if (isSetupMode) {
      if (secret.length < 8) {
        setError('Superadmin password must be at least 8 characters.');
        return;
      }
      if (secret !== confirmSecret) {
        setError('Password confirmation does not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await portalFetch<{
          authenticated: boolean;
          role: 'superadmin';
          subject: string;
          displayName: string;
          token: string;
          expiresAt: string;
        }>('/api/superadmin/setup', {
          method: 'POST',
          body: JSON.stringify({
            email: cleanedEmail,
            password: secret,
          }),
        });
        setInMemoryPortalToken(res.token, 'superadmin');
        setSecret('');
        setConfirmSecret('');
        onAuthenticated({
          role: 'superadmin',
          subject: res.subject,
          displayName: res.displayName,
          expiresAt: res.expiresAt,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to complete Superadmin setup.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await portalFetch<{
        authenticated: boolean;
        role: 'superadmin';
        subject: string;
        displayName: string;
        token: string;
        expiresAt: string;
      }>('/api/superadmin/login', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanedEmail,
          password: secret,
        }),
      });
      setInMemoryPortalToken(res.token, 'superadmin');
      setSecret('');
      onAuthenticated({
        role: 'superadmin',
        subject: res.subject,
        displayName: res.displayName,
        expiresAt: res.expiresAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid Superadmin credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14213D]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-login-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden my-auto">
        <div className="bg-[#14213D] px-6 py-5 text-white flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-[#D4A017]" aria-hidden="true" />
            </div>
            <div>
              {mode === 'superadmin' && (
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4A017]">
                  NSS GEC Godda · System Control
                </p>
              )}
              <h1 id="portal-login-modal-title" className={`font-heading text-lg font-bold text-white ${mode === 'superadmin' ? 'mt-0.5' : ''}`}>
                {mode === 'superadmin'
                  ? isSetupMode
                    ? 'Initial Superadmin Setup'
                    : 'Superadmin Sign In'
                  : 'Admin Sign In'}
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel and return to home"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {mode === 'superadmin' && (
            <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
              {isSetupMode
                ? 'Set up the Superadmin email and password once. This one-time lock protects full website control.'
                : 'Enter the Superadmin email and password to manage website content, settings, and admin accounts.'}
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="text-xs text-[#D71920] bg-red-50 border border-red-200 p-3 rounded-lg flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {checkingPolicy ? (
            <div className="py-8 text-center text-xs text-[#6B7280] flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#14213D]" aria-hidden="true" />
              <span>Checking portal security status...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {mode === 'admin' ? (
                <div>
                  <label
                    htmlFor="portal-admin-id"
                    className="block text-xs font-semibold text-[#14213D] mb-1.5"
                  >
                    Admin ID
                  </label>
                  <div className="relative">
                    <UserCheck
                      className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="portal-admin-id"
                      type="text"
                      autoFocus
                      autoComplete="username"
                      required
                      value={adminId}
                      onChange={(e) => setAdminId(e.target.value.toUpperCase())}
                      placeholder="Enter admin id"
                      className="w-full pl-9 pr-3 py-2.5 text-sm font-mono font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="portal-superadmin-email"
                    className="block text-xs font-semibold text-[#14213D] mb-1.5"
                  >
                    Superadmin Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="portal-superadmin-email"
                      type="email"
                      autoFocus
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="superadmin@gecgodda.ac.in"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="portal-secret-input"
                  className="block text-xs font-semibold text-[#14213D] mb-1.5"
                >
                  {mode === 'superadmin'
                    ? isSetupMode
                      ? 'Create Superadmin Password'
                      : 'Password'
                    : 'Admin Passcode'}
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="portal-secret-input"
                    type={showSecret ? 'text' : 'password'}
                    autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                    required
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder={
                      mode === 'superadmin'
                        ? isSetupMode
                          ? 'Minimum 8 characters'
                          : 'Enter password'
                        : 'Enter admin passcode'
                    }
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((prev) => !prev)}
                    aria-label={showSecret ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#14213D] cursor-pointer"
                  >
                    {showSecret ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {isSetupMode && (
                <div>
                  <label
                    htmlFor="portal-confirm-secret"
                    className="block text-xs font-semibold text-[#14213D] mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="portal-confirm-secret"
                      type={showSecret ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmSecret}
                      onChange={(e) => setConfirmSecret(e.target.value)}
                      placeholder="Re-enter Superadmin password"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={submitting}
                  className="px-4 py-2.5 border border-slate-300 text-[#14213D] hover:bg-slate-50 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#D71920] hover:bg-[#B51218] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>{isSetupMode ? 'Saving...' : 'Signing In...'}</span>
                    </>
                  ) : (
                    <span>{isSetupMode ? 'Save & Open Superadmin' : 'Sign In'}</span>
                  )}
                </button>
              </div>

              {mode === 'admin' && (
                <div className="pt-2 space-y-2.5">
                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                      <span className="bg-white px-2 text-[#6B7280]">Or Assigned Google Account</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleGoogleAdminSignIn()}
                    className="w-full py-2.5 px-4 bg-[#14213D] hover:bg-[#1E3158] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
