import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../firebase/AuthContext';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../firebase/config';

export const AdminLoginPage: React.FC = () => {
  const {
    user,
    role,
    emailVerified,
    initialSetupLocked,
    isStaff,
    loading: authLoading,
    authError,
    sessionNotice,
    clearSessionNotice,
    signInWithEmail,
    signInWithGoogle,
    registerWithEmail,
    resendVerificationEmail,
    reloadCurrentUser,
    claimInitialSuperAdmin,
    logout,
  } = useAuth();

  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'initial_setup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Initial Super Admin Setup form fields (shown only while initialSetupLocked === false)
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [setupKeyRequired, setSetupKeyRequired] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/bootstrap-policy')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { setupKeyRequired?: boolean } | null) => {
        if (active && data) {
          setSetupKeyRequired(Boolean(data.setupKeyRequired));
        }
      })
      .catch(() => {
        // Policy check defaults safely
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialSetupLocked && mode === 'initial_setup') {
      setMode('login');
    }
  }, [initialSetupLocked, mode]);

  if (!authLoading && user && emailVerified && isStaff) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setFormError('Enter your password to sign in.');
      return;
    }

    setSubmitting(true);
    try {
      const signedUser = await signInWithEmail(trimmedEmail, password);
      if (!signedUser.emailVerified) {
        setStatusMessage(
          'Signed in, but your email address is not yet verified. Verify your inbox link before accessing staff tools.'
        );
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFirstAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    if (initialSetupLocked) {
      setFormError('Initial Super Admin provisioning is already locked.');
      return;
    }

    const trimmedEmail = setupEmail.trim().toLowerCase();
    const trimmedName = setupName.trim();
    if (trimmedName.length < 2) {
      setFormError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (!setupKeyRequired && trimmedEmail !== BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      setFormError(
        `Initial web setup is restricted to the designated institutional email (${BOOTSTRAP_SUPER_ADMIN_EMAIL}), or run the Admin SDK provisioning CLI with --email.`
      );
      return;
    }
    if (setupPassword.length < 8) {
      setFormError('Choose a strong password of at least 8 characters.');
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setFormError('Password confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail(trimmedEmail, setupPassword, trimmedName);
      setStatusMessage(
        'Administrator account created in Firebase Authentication. Check your inbox for the verification link, then click "Verify & Activate Super Admin".'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Account creation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateSuperAdmin = async () => {
    setFormError(null);
    setStatusMessage(null);
    setSubmitting(true);
    try {
      const verified = await reloadCurrentUser();
      if (!verified) {
        setFormError(
          'Email is still marked unverified. Open the Firebase verification email in your inbox and try again.'
        );
        return;
      }
      await claimInitialSuperAdmin(setupKey);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Super Admin activation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setFormError(null);
    setStatusMessage(null);
    setSubmitting(true);
    try {
      await resendVerificationEmail();
      setStatusMessage(`Verification link sent to ${user?.email}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  const combinedError = formError || authError;

  return (
    <div className="min-h-[75vh] bg-[#F3F5F7] flex items-center justify-center px-4 py-10 sm:py-14">
      <div className="max-w-md w-full space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-[#14213D] text-white flex items-center justify-center mx-auto">
              <Shield className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D71920]">
              NSS GEC Godda · Restricted Portal
            </p>
            <h1 className="font-heading text-2xl font-bold text-[#14213D]">
              Administrator Sign In
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280]">
              Authorized Super Admins, Unit Admins, and Programme Officers only.
            </p>
          </div>

          {/* Session / Verification / Error Alerts */}
          {sessionNotice && (
            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 p-3 rounded-lg flex items-start justify-between gap-2">
              <span>{sessionNotice}</span>
              <button type="button" onClick={clearSessionNotice} className="underline shrink-0 font-semibold">
                Dismiss
              </button>
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 p-3 rounded-lg flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {combinedError && (
            <div
              role="alert"
              className="text-xs text-[#D71920] bg-red-50 border border-red-200 p-3 rounded-lg flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{combinedError}</span>
            </div>
          )}

          {/* Signed-in Pending Email Verification or Non-Staff Handling */}
          {authLoading ? (
            <div className="py-6 text-center text-sm text-[#6B7280]">
              Verifying authentication session...
            </div>
          ) : user && !emailVerified ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3 text-left">
              <div className="flex items-center gap-2 text-amber-950 font-semibold text-sm">
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Email Verification Required</span>
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                Signed in as <span className="font-semibold">{user.email}</span>. Click the verification link sent to your inbox before administrative roles can be verified or activated.
              </p>
              {!initialSetupLocked && setupKeyRequired && (
                <div>
                  <label htmlFor="verify-setup-key" className="block text-xs font-semibold text-[#14213D] mb-1">
                    Initial Setup Passcode
                  </label>
                  <input
                    id="verify-setup-key"
                    type="password"
                    value={setupKey}
                    onChange={(e) => setSetupKey(e.target.value)}
                    placeholder="Enter ADMIN_BOOTSTRAP_KEY"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
              )}
              <div className="flex flex-col gap-2 pt-1">
                {!initialSetupLocked ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleActivateSuperAdmin}
                    className="w-full py-2.5 px-4 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50 inline-flex items-center justify-center gap-2"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${submitting ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{submitting ? 'Checking Verification...' : 'I Verified Email — Activate Super Admin'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setSubmitting(true);
                      try {
                        await reloadCurrentUser();
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="w-full py-2.5 px-4 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] disabled:opacity-50"
                  >
                    {submitting ? 'Checking...' : 'Refresh Verification Status'}
                  </button>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleResendVerification}
                    className="flex-1 py-2 px-3 bg-white border border-slate-300 text-xs font-semibold text-[#14213D] rounded-md hover:bg-slate-50"
                  >
                    Resend Link
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="flex-1 py-2 px-3 bg-white border border-slate-300 text-xs font-semibold text-[#252525] rounded-md hover:bg-slate-50"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          ) : user && emailVerified && !isStaff ? (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-[#14213D]">
                    {!initialSetupLocked &&
                    (setupKeyRequired || user.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL)
                      ? 'Complete Initial Super Admin Setup'
                      : 'Staff Authorization Required'}
                  </p>
                  <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">
                    Signed in as <span className="font-semibold text-[#14213D]">{user.email}</span> (Role: <span className="font-mono">{role || 'volunteer'}</span>).
                  </p>
                </div>
              </div>

              {!initialSetupLocked &&
              (setupKeyRequired || user.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL) ? (
                <div className="space-y-3 pt-1 border-t border-slate-200">
                  <p className="text-xs text-[#252525]">
                    Initial provisioning is open once. Activating Super Admin will assign full privileges and immediately lock initial setup for all other accounts.
                  </p>
                  {setupKeyRequired && (
                    <div>
                      <label htmlFor="claim-setup-key" className="block text-xs font-semibold text-[#14213D] mb-1">
                        Server Setup Passcode
                      </label>
                      <input
                        id="claim-setup-key"
                        type="password"
                        value={setupKey}
                        onChange={(e) => setSetupKey(e.target.value)}
                        placeholder="Enter ADMIN_BOOTSTRAP_KEY"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleActivateSuperAdmin}
                    className="w-full py-2.5 px-4 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
                  >
                    {submitting ? 'Provisioning Super Admin...' : 'Activate Super Admin & Lock Setup'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#6B7280]">
                  Your account does not currently have unit administrator privileges. Ask the unit Super Admin to assign your role or sign in with an authorized account.
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Link
                  to="/volunteer"
                  className="flex-1 py-2 px-3 bg-[#14213D] text-white text-xs font-semibold rounded-md text-center"
                >
                  Volunteer Portal
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="flex-1 py-2 px-3 border border-slate-300 text-[#252525] text-xs font-semibold rounded-md hover:bg-white"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mode Switcher when Initial Setup is still unlocked */}
              {!initialSetupLocked && (
                <div className="grid grid-cols-2 gap-1 bg-[#F3F5F7] p-1 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setFormError(null);
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                      mode === 'login' ? 'bg-white text-[#14213D] shadow-xs' : 'text-[#6B7280] hover:text-[#14213D]'
                    }`}
                  >
                    Admin Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('initial_setup');
                      setFormError(null);
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                      mode === 'initial_setup'
                        ? 'bg-white text-[#D71920] shadow-xs'
                        : 'text-[#6B7280] hover:text-[#14213D]'
                    }`}
                  >
                    First Super Admin Setup
                  </button>
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleEmailSignIn} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="admin-email" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="admin-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@gecgodda.ac.in"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="admin-password" className="block text-xs font-semibold text-[#14213D]">
                        Password
                      </label>
                      <Link
                        to="/admin/forgot-password"
                        className="text-xs font-semibold text-[#D71920] hover:underline"
                      >
                        Forgot Password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="admin-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#14213D]"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <span>Sign In</span>
                    )}
                  </button>

                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                      <span className="bg-white px-2 text-[#6B7280]">Or Institutional SSO</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void signInWithGoogle()}
                    className="w-full py-2.5 px-4 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] transition-colors disabled:opacity-60"
                  >
                    Sign in with Google
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCreateFirstAccount} noValidate className="space-y-3.5">
                  <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-3 text-xs text-[#252525] leading-relaxed">
                    <p className="font-semibold text-[#14213D] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
                      One-Time Initial Provisioning
                    </p>
                    <p className="mt-1 text-[#6B7280]">
                      Creates your initial Firebase Auth account and binds <span className="font-mono text-[#14213D]">super_admin</span> permissions before permanently locking initial setup.
                      {!setupKeyRequired && (
                        <>
                          {' '}Authorized setup email: <span className="font-mono text-[#14213D]">{BOOTSTRAP_SUPER_ADMIN_EMAIL}</span>.
                        </>
                      )}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="setup-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                      Full Name
                    </label>
                    <input
                      id="setup-name"
                      type="text"
                      required
                      value={setupName}
                      onChange={(e) => setSetupName(e.target.value)}
                      placeholder="NSS Programme Coordinator"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>

                  <div>
                    <label htmlFor="setup-email" className="block text-xs font-semibold text-[#14213D] mb-1">
                      Super Admin Email Address
                    </label>
                    <input
                      id="setup-email"
                      type="email"
                      required
                      value={setupEmail}
                      onChange={(e) => setSetupEmail(e.target.value)}
                      placeholder={BOOTSTRAP_SUPER_ADMIN_EMAIL}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="setup-password" className="block text-xs font-semibold text-[#14213D] mb-1">
                        Password
                      </label>
                      <input
                        id="setup-password"
                        type="password"
                        required
                        value={setupPassword}
                        onChange={(e) => setSetupPassword(e.target.value)}
                        placeholder="Min 8 chars"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label htmlFor="setup-confirm" className="block text-xs font-semibold text-[#14213D] mb-1">
                        Confirm Password
                      </label>
                      <input
                        id="setup-confirm"
                        type="password"
                        required
                        value={setupConfirmPassword}
                        onChange={(e) => setSetupConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>

                  {setupKeyRequired && (
                    <div>
                      <label htmlFor="setup-key" className="block text-xs font-semibold text-[#14213D] mb-1">
                        Initial Setup Passcode
                      </label>
                      <input
                        id="setup-key"
                        type="password"
                        required
                        value={setupKey}
                        onChange={(e) => setSetupKey(e.target.value)}
                        placeholder="ADMIN_BOOTSTRAP_KEY"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>{submitting ? 'Creating Account...' : 'Create First Super Admin Account'}</span>
                  </button>

                  <p className="text-[11px] text-[#6B7280] leading-relaxed">
                    Alternatively, administrators managing their own Firebase project can run{' '}
                    <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[#14213D]">
                      npm run admin:provision
                    </code>{' '}
                    via Firebase Admin SDK CLI.
                  </p>
                </form>
              )}
            </>
          )}

          {/* Setup Lock Indicator */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-[#6B7280]">
            <span>
              {initialSetupLocked
                ? 'Initial Super Admin Setup: Locked'
                : 'Initial Super Admin Setup: Awaiting First Claim'}
            </span>
            <Link to="/" className="hover:text-[#14213D] underline font-medium">
              Public Site
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
