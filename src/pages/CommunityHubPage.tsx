import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, HeartHandshake, UserCheck, UserPlus } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { SectionReveal } from '../components/MotionPrimitives';
import { SafeImage } from '../components/SafeImage';

export const CommunityHubPage: React.FC = () => {
  const { t } = useI18n();

  const pathways = [
    {
      to: '/register',
      icon: UserPlus,
      title: t.communityHub.joinCardTitle,
      desc: t.communityHub.joinCardDesc,
      cta: t.nav.joinNss,
      primary: true,
    },
    {
      to: '/volunteer',
      icon: UserCheck,
      title: t.communityHub.portalCardTitle,
      desc: t.communityHub.portalCardDesc,
      cta: t.nav.volunteerPortal,
      primary: false,
    },
    {
      to: '/blood-donation',
      icon: Droplets,
      title: t.communityHub.bloodCardTitle,
      desc: t.communityHub.bloodCardDesc,
      cta: t.nav.bloodDonation,
      primary: false,
    },
  ];

  return (
    <div className="bg-white">
      <section className="bg-[#14213D] text-white py-12 border-b border-[#1E3158]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D4A017]">
            {t.brand.motto}
          </p>
          <h1 className="mt-2 font-heading text-3xl sm:text-4xl font-bold text-white">
            {t.communityHub.pageTitle}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-2xl">
            {t.communityHub.pageSubtitle}
          </p>
        </div>
      </section>

      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {pathways.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.to}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <Icon className="w-6 h-6 text-[#D71920]" aria-hidden="true" />
                  <h2 className="mt-4 font-heading text-xl font-bold text-[#14213D]">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm text-[#6B7280] leading-relaxed">{item.desc}</p>
                </div>
                <Link
                  to={item.to}
                  className={`mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-md transition-colors ${
                    item.primary
                      ? 'bg-[#D71920] text-white hover:bg-[#B51218]'
                      : 'bg-[#14213D] text-white hover:bg-[#1E3158]'
                  }`}
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            );
          })}
        </SectionReveal>
      </section>

      <section className="bg-white">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              <HeartHandshake className="w-4 h-4" aria-hidden="true" />
              <span>NSS GEC Godda</span>
            </div>
            <h2 className="mt-2 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
              {t.communityHub.outreachTitle}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#252525] leading-relaxed">
              {t.communityHub.outreachBody}
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link
                to="/activities"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158]"
              >
                <span>{t.communityHub.exploreActivities}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/events"
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-300 text-[#14213D] text-xs font-semibold rounded-md hover:bg-[#F3F5F7]"
              >
                <span>{t.nav.events}</span>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 aspect-[16/10]">
            <SafeImage
              src="/src/assets/images/hero_nss_service_1795836423855.jpg"
              alt="NSS GEC Godda student volunteers working in community plantation and outreach"
              className="w-full h-full object-cover"
            />
          </div>
        </SectionReveal>
      </section>
    </div>
  );
};
