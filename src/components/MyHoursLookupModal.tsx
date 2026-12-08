import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMyHoursModal } from '../context/MyHoursModalContext';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublicVolunteerHoursById } from '../firebase/services';
import type { PublicVolunteerHoursLedger } from '../types/nss';
import { isValidVolunteerLookupId, normalizeVolunteerIdInput } from '../utils/validation';

export const MyHoursLookupModal: React.FC = () => {
  const { isOpen, initialVolunteerId, closeModal } = useMyHoursModal();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [volunteerIdInput, setVolunteerIdInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [matchedLedger, setMatchedLedger] = useState<PublicVolunteerHoursLedger | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setVolunteerIdInput(initialVolunteerId || '');
      setErrorMsg('');
      setMatchedLedger(null);
      const focusTimer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(focusTimer);
    }
    return undefined;
  }, [isOpen, initialVolunteerId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        closeModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, closeModal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeVolunteerIdInput(volunteerIdInput);
    if (!cleaned || !isValidVolunteerLookupId(cleaned)) {
      setErrorMsg(t.myHours.invalidIdError);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const ledger = await fetchPublicVolunteerHoursById(cleaned);
      if (!ledger) {
        setErrorMsg(t.myHours.notFoundError);
        return;
      }
      setMatchedLedger(ledger);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenFullDashboard = () => {
    if (!matchedLedger) return;
    const targetLedger = matchedLedger;
    closeModal();
    navigate(`/my-hours?vid=${encodeURIComponent(targetLedger.volunteerId)}`, {
      state: { ledger: targetLedger },
    });
  };

  const handleResetLookup = () => {
    setMatchedLedger(null);
    setErrorMsg('');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="my-hours-modal-title"
          aria-describedby="my-hours-modal-desc"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!submitting) closeModal();
            }}
            className="fixed inset-0 bg-[#14213D]/55 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`relative w-full ${
              matchedLedger ? 'max-w-lg' : 'max-w-md'
            } max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-2xl z-10`}
          >
            {/* Header Strip */}
            <div className="bg-[#14213D] px-6 py-5 text-white flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-[#D4A017]" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="my-hours-modal-title"
                    className="font-heading text-lg font-bold text-white leading-snug"
                  >
                    {t.myHours.modalTitle}
                  </h2>
                  <p id="my-hours-modal-desc" className="mt-1 text-xs text-slate-200 leading-relaxed">
                    {t.myHours.modalSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {matchedLedger ? (
              <div className="p-6 space-y-4">
                {/* Volunteer Identity & Verified Total */}
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F3F5F7] border border-slate-200 flex items-center justify-center shrink-0">
                      <UserCheck className="w-5 h-5 text-[#14213D]" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-heading text-base font-bold text-[#14213D]">
                        {matchedLedger.fullName}
                      </h3>
                      <p className="font-mono text-xs font-semibold text-[#D71920]">
                        {matchedLedger.volunteerId}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7280]">
                        {matchedLedger.department}
                        {matchedLedger.batch && matchedLedger.batch !== '—'
                          ? ` · ${matchedLedger.batch}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 bg-[#14213D] text-white px-3.5 py-2 rounded-xl">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                      Approved Hours
                    </span>
                    <span className="font-heading text-xl font-bold tabular-nums">
                      {matchedLedger.totalHours} hrs
                    </span>
                  </div>
                </div>

                {/* Quick Metrics */}
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-2.5">
                    <span className="block text-[10px] font-semibold uppercase text-[#6B7280]">
                      Verified Events
                    </span>
                    <span className="mt-0.5 block font-heading text-base font-bold text-[#14213D] tabular-nums">
                      {matchedLedger.eventsAttendedCount}
                    </span>
                  </div>
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-2.5">
                    <span className="block text-[10px] font-semibold uppercase text-[#6B7280]">
                      Pending Hours
                    </span>
                    <span className="mt-0.5 block font-heading text-base font-bold text-amber-800 tabular-nums">
                      {matchedLedger.pendingHours} hrs
                    </span>
                  </div>
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-2.5">
                    <span className="block text-[10px] font-semibold uppercase text-[#6B7280]">
                      Entries Logged
                    </span>
                    <span className="mt-0.5 block font-heading text-base font-bold text-[#14213D] tabular-nums">
                      {matchedLedger.records.length}
                    </span>
                  </div>
                </div>

                {/* Recent Event Entries inside Popup */}
                {matchedLedger.records.length > 0 && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-3.5 py-2 bg-[#F3F5F7] border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-[#14213D]">
                      Recorded Activities
                    </div>
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {matchedLedger.records.map((rec, idx) => (
                        <div
                          key={`${rec.eventId || idx}-${rec.eventDate}`}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#14213D] truncate">{rec.eventTitle}</p>
                            <p className="text-[11px] text-[#6B7280] tabular-nums">
                              {rec.eventDate || '—'} · {rec.status}
                            </p>
                          </div>
                          <div className="text-right shrink-0 flex items-center gap-2">
                            <span
                              className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                rec.verificationStatus === 'Approved'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : rec.verificationStatus === 'Rejected'
                                    ? 'bg-red-50 text-[#D71920] border-red-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {rec.verificationStatus}
                            </span>
                            <span className="font-bold text-[#14213D] tabular-nums">
                              {rec.hoursCredited}h
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleResetLookup}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#14213D] border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.myHours.checkAnotherId}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenFullDashboard}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Full Dashboard &amp; PDF</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              /* Form Body */
              <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="my-hours-unique-id-input"
                    className="block text-xs font-bold uppercase tracking-wider text-[#14213D] mb-2"
                  >
                    {t.myHours.idInputLabel}
                  </label>
                  <input
                    ref={inputRef}
                    id="my-hours-unique-id-input"
                    name="volunteerId"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={volunteerIdInput}
                    onChange={(e) => {
                      setVolunteerIdInput(e.target.value.toUpperCase());
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder={t.myHours.idInputPlaceholder}
                    aria-invalid={Boolean(errorMsg)}
                    aria-describedby={errorMsg ? 'my-hours-modal-error' : undefined}
                    className="w-full px-3.5 py-2.5 text-sm font-mono font-semibold text-[#14213D] bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14213D] focus:border-[#14213D] placeholder:font-sans placeholder:font-normal placeholder:text-slate-400"
                  />
                </div>

                {errorMsg && (
                  <div
                    id="my-hours-modal-error"
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#D71920] font-medium"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={submitting}
                    className="px-4 py-2.5 text-xs font-semibold text-[#4B5563] border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>{t.myHours.checking}</span>
                      </>
                    ) : (
                      <>
                        <span>{t.myHours.enterButton}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-[11px] text-[#6B7280] leading-relaxed">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{t.myHours.privacyNote}</span>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
