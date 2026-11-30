import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { SiteSettings } from '../types/nss';
import { SafeImage } from '../components/SafeImage';

interface AboutUnitPageProps {
  settings: SiteSettings;
  embedded?: boolean;
}

export const AboutUnitPage: React.FC<AboutUnitPageProps> = ({ settings, embedded = false }) => {
  const { t, pickText } = useI18n();

  const intro = pickText(settings.aboutUnitIntro, settings.aboutUnitIntroHi, t.aboutUnit.defaultIntro);
  const vision = pickText(settings.aboutUnitVision, settings.aboutUnitVisionHi, t.aboutUnit.defaultVision);
  const mission = pickText(settings.aboutUnitMission, settings.aboutUnitMissionHi, t.aboutUnit.defaultMission);

  return (
    <div className="bg-white">
      {!embedded && (
        <section className="bg-[#F3F5F7] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.brand.collegeName}
            </p>
            <h1 className="mt-2 font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
              {t.aboutUnit.pageTitle}
            </h1>
            <p className="mt-3 text-base text-[#6B7280] max-w-3xl leading-relaxed">
              {t.aboutUnit.pageSubtitle}
            </p>
          </div>
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-base text-[#252525] leading-relaxed">{intro}</p>
            <p className="text-xs text-[#6B7280] bg-[#F3F5F7] border border-slate-200 rounded-md p-3.5">
              {t.aboutUnit.institutionalNote}
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-xl overflow-hidden border border-slate-200 aspect-video bg-[#F3F5F7]">
              <SafeImage
                src="/src/assets/images/activity_literacy_drive_1795836425153.jpg"
                alt="NSS GEC Godda community outreach and educational engagement"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">{t.aboutNss.visionTitle}</h2>
            <p className="mt-3 text-sm sm:text-base text-[#252525] leading-relaxed">{vision}</p>
          </div>
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">{t.aboutNss.missionTitle}</h2>
            <p className="mt-3 text-sm sm:text-base text-[#252525] leading-relaxed">{mission}</p>
          </div>
        </div>

        <div>
          <h2 className="font-heading text-2xl font-bold text-[#14213D]">
            {t.aboutUnit.objectivesTitle}
          </h2>
          <ul className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {t.aboutUnit.objectivesList.map((item, idx) => (
              <li key={idx} className="p-4 bg-white border border-slate-200 rounded-lg text-sm text-[#252525]">
                <span className="font-semibold text-[#D71920] mr-2 tabular-nums">0{idx + 1}.</span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-heading text-2xl font-bold text-[#14213D]">
            {t.aboutUnit.focusAreasTitle}
          </h2>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {t.aboutUnit.focusAreas.map((area) => (
              <div key={area.title} className="bg-white border border-slate-200 rounded-lg p-5">
                <h3 className="font-heading text-base font-semibold text-[#14213D]">{area.title}</h3>
                <p className="mt-2 text-sm text-[#6B7280] leading-relaxed">{area.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-2">
          <Link
            to="/team"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-sm font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
          >
            <span>{t.nav.team}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            to="/activities"
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-200 text-[#14213D] text-sm font-semibold rounded-md hover:bg-[#F3F5F7] transition-colors"
          >
            <span>{t.nav.activities}</span>
          </Link>
        </div>
      </section>
    </div>
  );
};
