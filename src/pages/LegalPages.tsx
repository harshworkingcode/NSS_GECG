import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { SiteLegalContent } from '../types/nss';
import { parsePolicyParagraphs } from '../utils/security';

interface LegalPageProps {
  legal: SiteLegalContent;
}

export const PrivacyPolicyPage: React.FC<LegalPageProps> = ({ legal }) => {
  const { t, pickText } = useI18n();
  const body = pickText(legal.privacyPolicy, legal.privacyPolicyHi);
  const paragraphs = parsePolicyParagraphs(body);

  return (
    <div className="bg-white">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D71920] mb-2">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.brand.shortTitle}</span>
          </div>
          <h1 className="font-heading text-3xl font-bold text-[#14213D]">
            {t.footer.privacyPolicy}
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">{t.brand.fullTitle}</p>
          {legal.lastUpdated && (
            <p className="mt-2 text-xs text-[#6B7280] tabular-nums">
              {t.common.date}: {legal.lastUpdated}
            </p>
          )}
        </div>
      </section>
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-5 text-sm text-[#252525] leading-relaxed">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </section>
    </div>
  );
};

export const TermsPage: React.FC<LegalPageProps> = ({ legal }) => {
  const { t, pickText } = useI18n();
  const body = pickText(legal.termsConditions, legal.termsConditionsHi);
  const paragraphs = parsePolicyParagraphs(body);

  return (
    <div className="bg-white">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D71920] mb-2">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.brand.shortTitle}</span>
          </div>
          <h1 className="font-heading text-3xl font-bold text-[#14213D]">
            {t.footer.termsConditions}
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">{t.brand.fullTitle}</p>
          {legal.lastUpdated && (
            <p className="mt-2 text-xs text-[#6B7280] tabular-nums">
              {t.common.date}: {legal.lastUpdated}
            </p>
          )}
        </div>
      </section>
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-5 text-sm text-[#252525] leading-relaxed">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </section>
    </div>
  );
};
