import React, { useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { SiteSettings } from '../types/nss';
import { AboutUnitPage } from './AboutUnitPage';
import { AboutNssPage } from './AboutNssPage';
import { TeamPage } from './TeamPage';

interface AboutHubPageProps {
  settings: SiteSettings;
}

type AboutSectionTab = 'unit' | 'nss' | 'team';

export const AboutHubPage: React.FC<AboutHubPageProps> = ({ settings }) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<AboutSectionTab>('unit');

  const tabs: { key: AboutSectionTab; label: string }[] = [
    { key: 'unit', label: t.aboutHub.unitTab },
    { key: 'nss', label: t.aboutHub.nssTab },
    { key: 'team', label: t.aboutHub.teamTab },
  ];

  return (
    <div className="bg-white">
      <div className="bg-[#14213D] text-white border-b border-[#1E3158]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D4A017]">
            {t.brand.institutionUpper}
          </p>
          <h1 className="mt-2 font-heading text-3xl sm:text-4xl font-bold text-white">
            {t.aboutHub.pageTitle}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            {t.aboutHub.pageSubtitle}
          </p>

          <div
            className="mt-6 inline-flex flex-wrap items-center gap-1 p-1 bg-[#1E3158] rounded-lg"
            role="tablist"
            aria-label="About sections"
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  activeTab === tab.key
                    ? 'bg-white text-[#14213D]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        {activeTab === 'unit' && <AboutUnitPage settings={settings} embedded />}
        {activeTab === 'nss' && <AboutNssPage embedded />}
        {activeTab === 'team' && <TeamPage embedded />}
      </div>
    </div>
  );
};
