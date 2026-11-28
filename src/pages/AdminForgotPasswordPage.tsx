import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Mail, RefreshCw } from 'lucide-react';
import { useAuth } from '../firebase/AuthContext';

export const AdminForgotPasswordPage: React.FC = () => {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitted(false);

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid email address to receive a password reset link.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(trimmed);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-[#F3F5F7] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl shadow-xs p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#14213D] text-white flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D71920]">
            NSS GEC Godda · Account Recovery
          </p>
          <h1 className="font-heading text-2xl font-bold text-[#14213D]">
            Reset Administrator Password
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280]">
            Enter your registered administrator email address to receive a Firebase password reset link.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="text-xs text-[#D71920] bg-red-50 border border-red-200 p-3 rounded-lg flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {submitted ? (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 space-y-2 text-xs text-emerald-950"
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Password Reset Email Dispatched</span>
            </div>
            <p className="leading-relaxed text-emerald-900">
              If an email/password account is registered for <span className="font-semibold">{email.trim()}</span>, Firebase Authentication has sent a reset link. Check both Inbox and Spam folders.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                Administrator Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reset-email"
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

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Sending Reset Link...</span>
                </>
              ) : (
                <span>Send Password Reset Link</span>
              )}
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 font-semibold text-[#14213D] hover:text-[#D71920]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Admin Sign In</span>
          </Link>
          <Link to="/" className="text-[#6B7280] hover:text-[#14213D] underline">
            Public Website
          </Link>
        </div>
      </div>
    </div>
  );
};
