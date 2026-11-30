import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export const AboutNssPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { t } = useI18n();

  return (
    <div className="bg-white">
      {!embedded && (
        <section className="bg-[#F3F5F7] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.brand.motto}
            </p>
            <h1 className="mt-2 font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
              {t.aboutNss.pageTitle}
            </h1>
            <p className="mt-3 text-base text-[#6B7280] max-w-3xl leading-relaxed">
              {t.aboutNss.pageSubtitle}
            </p>
          </div>
        </section>
      )}

      {/* Main Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="font-heading text-2xl font-bold text-[#14213D]">
                {t.aboutNss.introTitle}
              </h2>
              <p className="mt-3 text-base text-[#252525] leading-relaxed">
                {t.aboutNss.introText}
              </p>
            </div>
            <div>
              <h2 className="font-heading text-2xl font-bold text-[#14213D]">
                {t.aboutNss.historyTitle}
              </h2>
              <p className="mt-3 text-base text-[#252525] leading-relaxed">
                {t.aboutNss.historyText}
              </p>
            </div>
          </div>

          {/* Motto & Symbol Card */}
          <div className="lg:col-span-5 bg-[#F3F5F7] border border-slate-200 rounded-xl p-6 space-y-6">
            <div>
              <h3 className="font-heading text-lg font-bold text-[#D71920]">
                {t.aboutNss.mottoTitle}
              </h3>
              <p className="mt-2 text-sm text-[#252525] leading-relaxed">
                {t.aboutNss.mottoText}
              </p>
            </div>
            <div className="pt-5 border-t border-slate-200">
              <div className="flex items-start gap-4">
                <svg viewBox="0 0 80 80" className="w-16 h-16 shrink-0" aria-label="Konark Wheel Symbol Representation">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="#D71920" strokeWidth="4" />
                  <circle cx="40" cy="40" r="24" fill="none" stroke="#14213D" strokeWidth="3" />
                  <circle cx="40" cy="40" r="5" fill="#D71920" />
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                    <line
                      key={angle}
                      x1="40"
                      y1="40"
                      x2={40 + 23 * Math.cos((angle * Math.PI) / 180)}
                      y2={40 + 23 * Math.sin((angle * Math.PI) / 180)}
                      stroke="#14213D"
                      strokeWidth="2"
                    />
                  ))}
                </svg>
                <div>
                  <h3 className="font-heading text-lg font-bold text-[#14213D]">
                    {t.aboutNss.symbolTitle}
                  </h3>
                  <p className="mt-2 text-sm text-[#252525] leading-relaxed">
                    {t.aboutNss.symbolText}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Vision & Mission */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">
              {t.aboutNss.visionTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#252525] leading-relaxed">
              {t.aboutNss.visionText}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">
              {t.aboutNss.missionTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#252525] leading-relaxed">
              {t.aboutNss.missionText}
            </p>
          </div>
        </div>

        {/* Objectives */}
        <div>
          <h2 className="font-heading text-2xl font-bold text-[#14213D]">
            {t.aboutNss.objectivesTitle}
          </h2>
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {t.aboutNss.objectives.map((obj, idx) => (
              <div key={idx} className="flex items-start gap-3 p-4 bg-[#F3F5F7] border border-slate-200 rounded-lg">
                <CheckCircle2 className="w-5 h-5 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm text-[#252525] leading-relaxed">{obj}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Four Pillars */}
        <div>
          <h2 className="font-heading text-2xl font-bold text-[#14213D]">
            {t.aboutNss.pillarsTitle}
          </h2>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {t.aboutNss.pillars.map((pillar, i) => (
              <div key={pillar.title} className="bg-white border border-slate-200 rounded-lg p-5">
                <span className="text-xs font-semibold text-[#D71920] tabular-nums">
                  0{i + 1}.
                </span>
                <h3 className="mt-1 font-heading text-base font-semibold text-[#14213D]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm text-[#6B7280] leading-relaxed">{pillar.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 flex flex-wrap gap-4">
          <Link
            to="/about-unit"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-sm font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
          >
            <span>{t.nav.aboutUnit}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors"
          >
            <span>{t.nav.joinNss}</span>
          </Link>
        </div>
      </section>
    </div>
  );
};
