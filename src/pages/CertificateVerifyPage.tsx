import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Search, ShieldAlert, XCircle } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { verifyCertificateById } from '../firebase/services';
import type { CertificateVerification } from '../types/nss';

export const CertificateVerifyPage: React.FC = () => {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [certIdInput, setCertIdInput] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<CertificateVerification | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const runLookup = async (rawId: string) => {
    const cleaned = rawId.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setSearched(false);
    setLookupError(null);
    try {
      const record = await verifyCertificateById(cleaned);
      setResult(record);
      setSearched(true);
    } catch (err) {
      setResult(null);
      setSearched(false);
      setLookupError(err instanceof Error ? err.message : 'Unable to verify certificate right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      setCertIdInput(initialId);
      void runLookup(initialId);
    }
  }, [initialId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = certIdInput.trim().toUpperCase();
    if (!cleaned) return;
    setSearchParams({ id: cleaned });
    void runLookup(cleaned);
  };

  return (
    <div className="bg-[#F3F5F7] min-h-[75vh]">
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
            {t.brand.shortTitle}
          </p>
          <h1 className="mt-2 font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.verify.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl mx-auto">
            {t.verify.pageSubtitle}
          </p>
        </div>
      </section>

      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <label htmlFor="verify-cert-id" className="block text-xs font-semibold text-[#14213D]">
              {t.verify.inputLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="verify-cert-id"
                type="text"
                value={certIdInput}
                onChange={(e) => setCertIdInput(e.target.value)}
                placeholder={t.verify.inputPlaceholder}
                className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-md text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-6 py-2.5 bg-[#14213D] text-white text-sm font-semibold rounded-md hover:bg-[#1E3158] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? t.verify.searching : t.verify.verifyButton}</span>
              </button>
            </div>
          </form>

          {lookupError && (
            <div role="alert" className="mt-6 p-5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950">
              {lookupError}
            </div>
          )}

          {searched && !result && (
            <div role="status" className="mt-6 p-5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <XCircle className="w-5 h-5 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-heading text-sm font-bold text-[#D71920]">
                  {t.verify.notFoundTitle}
                </h2>
                <p className="mt-1 text-xs text-red-900">{t.verify.notFoundBody}</p>
              </div>
            </div>
          )}

          {result && (
            <div
              role="status"
              className={`mt-6 border rounded-xl p-6 ${
                result.status === 'Valid'
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-red-50/70 border-red-200'
              }`}
            >
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200">
                {result.status === 'Valid' ? (
                  <>
                    <CheckCircle2 className="w-6 h-6 text-emerald-700" aria-hidden="true" />
                    <h2 className="font-heading text-lg font-bold text-emerald-900">
                      {t.verify.validStatus}
                    </h2>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-6 h-6 text-[#D71920]" aria-hidden="true" />
                    <h2 className="font-heading text-lg font-bold text-[#D71920]">
                      {t.verify.revokedStatus}
                    </h2>
                  </>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[#6B7280]">{t.verify.certificateId}</dt>
                  <dd className="font-mono font-bold text-[#14213D] mt-0.5">{result.certificateId}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">{t.verify.recipientName}</dt>
                  <dd className="font-semibold text-[#14213D] mt-0.5">{result.recipientName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">{t.verify.certificateType}</dt>
                  <dd className="text-[#252525] mt-0.5">{result.certificateType}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">{t.verify.eventName}</dt>
                  <dd className="text-[#252525] mt-0.5">{result.eventName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">{t.verify.issueDate}</dt>
                  <dd className="tabular-nums text-[#252525] mt-0.5">{result.issueDate}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">{t.verify.issuingOrg}</dt>
                  <dd className="text-[#252525] mt-0.5">{result.issuingOrganisation}</dd>
                </div>
              </dl>

              {result.status === 'Revoked' && result.revokedReason && (
                <div className="mt-4 pt-3 border-t border-red-200 text-xs text-red-900">
                  <span className="font-semibold">{t.verify.revokedReason}: </span>
                  {result.revokedReason}
                </div>
              )}
            </div>
          )}

          <p className="mt-6 text-xs text-[#6B7280] text-center">{t.verify.privacyNotice}</p>
        </div>
      </section>
    </div>
  );
};
