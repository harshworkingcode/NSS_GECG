import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type { NssEvent } from '../../types/nss';
import { formatReadableDate, getHomeEventsList } from '../../utils/homepage';
import { SafeImage } from '../SafeImage';
import { SectionReveal } from '../MotionPrimitives';

interface LatestEventsSectionProps {
  events: NssEvent[];
  loading: boolean;
  onSelectEvent: (evt: NssEvent) => void;
}

export const LatestEventsSection: React.FC<LatestEventsSectionProps> = ({
  events,
  loading,
  onSelectEvent,
}) => {
  const { lang, t, pickText } = useI18n();
  const visibleEvents = getHomeEventsList(events, 4);
  const gridColsClass =
    visibleEvents.length === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3';

  return (
    <section
      id="latest-events"
      className="bg-white border-b border-slate-200"
      aria-labelledby="latest-events-heading"
    >
      <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <h2
            id="latest-events-heading"
            className="font-heading text-2xl sm:text-3xl font-bold text-[#14213D]"
          >
            {t.home.latestEventsHeading}
          </h2>
          <Link
            to="/events"
            className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{t.home.seeAllEvents}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 bg-[#F3F5F7] border border-slate-200 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-8 text-center text-sm text-[#6B7280]">
            {t.home.noEventsYet}
          </div>
        ) : (
          <div className={`grid grid-cols-1 ${gridColsClass} gap-6`}>
            {visibleEvents.map((evt) => (
              <article
                key={evt.id}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
              >
                <div className="aspect-[16/10] bg-[#F3F5F7] overflow-hidden">
                  <SafeImage
                    src={evt.coverImage}
                    alt={pickText(evt.title, evt.titleHi)}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    sizes="(max-width: 768px) 100vw, 25vw"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#D71920]">{evt.category}</span>
                    <span aria-hidden="true" className="text-[#6B7280]">
                      ·
                    </span>
                    <span className="font-medium text-[#14213D]">{evt.registrationStatus}</span>
                  </div>
                  <h3 className="mt-2 font-heading text-lg font-semibold text-[#14213D] line-clamp-2">
                    {pickText(evt.title, evt.titleHi)}
                  </h3>
                  <div className="mt-2 space-y-1 text-xs text-[#6B7280]">
                    <p className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
                      <span>{formatReadableDate(evt.date, lang)}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#14213D] shrink-0" aria-hidden="true" />
                      <span className="truncate">{evt.venue}</span>
                    </p>
                  </div>
                  <p className="mt-3 text-sm text-[#4B5563] line-clamp-2 flex-1">
                    {pickText(evt.description, evt.descriptionHi)}
                  </p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(evt)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:text-[#D71920] transition-colors"
                    >
                      <span>{t.home.eventDetailsCta}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <Link
                      to={`/events?id=${evt.id}`}
                      className="text-xs font-semibold text-[#D71920] hover:underline"
                    >
                      {t.home.seeAllEvents}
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
