import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, BookOpen, HelpCircle, Image as ImageIcon, ShieldCheck, PackageSearch } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { SectionReveal } from '../components/MotionPrimitives';

export const ResourcesHubPage: React.FC = () => {
  const { t } = useI18n();

  const cards = [
    {
      to: '/notices',
      icon: Bell,
      title: t.resourcesHub.noticesTitle,
      desc: t.resourcesHub.noticesDesc,
    },
    {
      to: '/blog',
      icon: BookOpen,
      title: t.resourcesHub.blogTitle,
      desc: t.resourcesHub.blogDesc,
    },
    {
      to: '/faqs',
      icon: HelpCircle,
      title: t.resourcesHub.faqsTitle,
      desc: t.resourcesHub.faqsDesc,
    },
    {
      to: '/gallery',
      icon: ImageIcon,
      title: t.resourcesHub.galleryTitle,
      desc: t.resourcesHub.galleryDesc,
    },
    {
      to: '/certificate-verify',
      icon: ShieldCheck,
      title: t.resourcesHub.verifyTitle,
      desc: t.resourcesHub.verifyDesc,
    },
    {
      to: '/orders',
      icon: PackageSearch,
      title: t.store.orderTrackingTitle,
      desc: t.store.orderTrackingSubtitle,
    },
  ];

  return (
    <div className="bg-white">
      <section className="bg-[#14213D] text-white py-12 border-b border-[#1E3158]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white">
            {t.resourcesHub.pageTitle}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-2xl">
            {t.resourcesHub.pageSubtitle}
          </p>
        </div>
      </section>

      <section className="bg-[#F3F5F7] py-12">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-[#14213D] transition-colors"
              >
                <div>
                  <Icon className="w-6 h-6 text-[#D71920]" aria-hidden="true" />
                  <h2 className="mt-4 font-heading text-lg font-bold text-[#14213D] group-hover:text-[#D71920] transition-colors">
                    {card.title}
                  </h2>
                  <p className="mt-2 text-sm text-[#6B7280] leading-relaxed">{card.desc}</p>
                </div>
                <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                  <span>{t.common.readMore}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </SectionReveal>
      </section>
    </div>
  );
};
