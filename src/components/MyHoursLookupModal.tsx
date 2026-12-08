import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Clock, Loader2, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMyHoursModal } from '../context/MyHoursModalContext';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublicVolunteerHoursById } from '../firebase/services';
import { isValidVolunteerLookupId, normalizeVolunteerIdInput } from '../utils/validation';

export const MyHoursLookupModal: React.FC = () => {
  const { isOpen, initialVolunteerId, closeModal } = useMyHoursModal();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [volunteerIdInput, setVolunteerIdInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setVolunteerIdInput(initialVolunteerId || '');
      setErrorMsg('');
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
      closeModal();
      navigate(`/my-hours?vid=${encodeURIComponent(ledger.volunteerId)}`, {
        state: { ledger },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.common.error);
    } finally {
      setSubmitting(false);
    }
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
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-10"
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

            {/* Form Body */}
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
