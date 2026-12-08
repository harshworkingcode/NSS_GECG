import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Users } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type { NssActivity } from '../../types/nss';
import {
  extractDistinctCategories,
  formatReadableDate,
  getHomeActivitiesList,
} from '../../utils/homepage';
import { SafeImage } from '../SafeImage';
import { SectionReveal } from '../MotionPrimitives';

interface RecentActivitiesSectionProps {
  activities: NssActivity[];
  loading: boolean;
}

export const RecentActivitiesSection: React.FC<RecentActivitiesSectionProps> = ({
  activities,
  loading,
}) => {
  const { lang, t, pickText } = useI18n();
  const visibleActivities = getHomeActivitiesList(activities, 3);
  const categories = extractDistinctCategories(visibleActivities);

  return (
    <section
      id="recent-activities"
      className="bg-[#F3F5F7] border-b border-slate-200"
      aria-labelledby="recent-activities-heading"
    >
      <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2
              id="recent-activities-heading"
              className="font-heading text-2xl sm:text-3xl font-bold text-[#14213D]"
            >
              {t.home.recentActivitiesHeading}
            </h2>
            {categories.length > 0 && (
              <p className="mt-1 text-xs text-[#6B7280]">{categories.join(' · ')}</p>
            )}
          </div>
          <Link
            to="/activities"
            className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{t.home.seeAllActivities}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : visibleActivities.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-[#6B7280]">
            {t.home.noActivitiesYet}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visibleActivities.map((act) => (
              <article
                key={act.id}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
              >
                <div className="aspect-[16/10] bg-[#F3F5F7] overflow-hidden">
                  <SafeImage
                    src={act.coverImage}
                    alt={pickText(act.title, act.titleHi)}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                    <span className="font-semibold text-[#D71920]">{act.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatReadableDate(act.date, lang)}</span>
                  </div>
                  <h3 className="mt-2 font-heading text-lg font-semibold text-[#14213D] line-clamp-2">
                    {pickText(act.title, act.titleHi)}
                  </h3>
                  <p className="mt-2 text-sm text-[#4B5563] line-clamp-2 leading-relaxed flex-1">
                    {pickText(act.shortDescription, act.shortDescriptionHi)}
                  </p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#6B7280] tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
                      <span>
                        {act.participantsCount} {t.activities.participants}
                      </span>
                    </span>
                    <Link
                      to={`/activities/${act.id}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#14213D] hover:text-[#D71920] transition-colors"
                    >
                      <span>{t.home.viewActivity}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </SectionReveal>
    </section>
  );
};
