import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  ExternalLink,
  MapPin,
  Megaphone,
  Pin,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type { LatestUpdateCategory, LatestUpdateItem } from '../../types/nss';
import { formatReadableDate, partitionLatestUpdates } from '../../utils/homepage';
import { isSafeUrl } from '../../utils/validation';
import { SectionReveal } from '../MotionPrimitives';

interface LatestUpdatesSectionProps {
  updates: LatestUpdateItem[];
  loading: boolean;
}

type MobileFilterTab = 'ALL' | LatestUpdateCategory;

export const LatestUpdatesSection: React.FC<LatestUpdatesSectionProps> = ({
  updates,
  loading,
}) => {
  const { lang, t, pickText } = useI18n();
  const [mobileTab, setMobileTab] = useState<MobileFilterTab>('ALL');

  const partitioned = useMemo(() => partitionLatestUpdates(updates), [updates]);

  const announcementsPreview = partitioned.announcements.slice(0, 5);
  const upcomingEventsPreview = partitioned.upcomingEvents.slice(0, 5);

  const mobileFilteredItems = useMemo(() => {
    if (mobileTab === 'Announcement') return announcementsPreview;
    if (mobileTab === 'UpcomingEvent') return upcomingEventsPreview;
    return [
      ...announcementsPreview.slice(0, 3),
      ...upcomingEventsPreview.slice(0, 3),
    ];
  }, [mobileTab, announcementsPreview, upcomingEventsPreview]);

  const renderUpdateRow = (item: LatestUpdateItem) => {
    const title = pickText(item.title, item.titleHi);
    const summary = pickText(item.summary, item.summaryHi);
    const formattedDate = formatReadableDate(item.publishedDate, lang);
    const linkUrl =
      (item.actionUrl && isSafeUrl(item.actionUrl) && item.actionUrl) ||
      (item.attachmentUrl && isSafeUrl(item.attachmentUrl) && item.attachmentUrl) ||
      '';
    const isExternal = /^https?:\/\//i.test(linkUrl);

    return (
      <li
        key={item.id}
        className="py-3.5 first:pt-1 last:pb-1 border-b last:border-b-0 border-slate-200/80"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
          {item.pinned && (
            <>
              <span className="inline-flex items-center gap-1 font-semibold text-[#D71920]">
                <Pin className="w-3 h-3" aria-hidden="true" />
                <span>{t.home.pinnedNoticeLabel}</span>
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-medium text-[#14213D] tabular-nums">{formattedDate}</span>
          {item.venue && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#4B5563]">
                <MapPin className="w-3 h-3 text-[#6B7280]" aria-hidden="true" />
                <span>{item.venue}</span>
              </span>
            </>
          )}
        </div>

        <h4 className="mt-1 font-heading text-sm font-semibold text-[#14213D] leading-snug">
          {title}
        </h4>

        {summary && (
          <p className="mt-1 text-xs sm:text-sm text-[#4B5563] line-clamp-2 leading-relaxed">
            {summary}
          </p>
        )}

        {linkUrl && (
          <div className="mt-2">
            {isExternal ? (
              <a
                href={linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:text-[#B51218] transition-colors"
              >
                <span>{t.updates.openLink}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            ) : (
              <Link
                to={linkUrl}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:text-[#B51218] transition-colors"
              >
                <span>{t.updates.openLink}</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </li>
    );
  };

  const categoryLabel = (category: LatestUpdateCategory) => {
    if (category === 'Announcement') return t.home.announcementsGroup;
    return t.home.upcomingEventsGroup;
  };

  return (
    <section
      id="latest-updates"
      className="bg-white border-b border-slate-200"
      aria-labelledby="latest-updates-heading"
    >
      <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.home.latestUpdatesKicker}
            </p>
            <h2
              id="latest-updates-heading"
              className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]"
            >
              {t.home.latestUpdatesHeading}
            </h2>
            <p className="mt-1.5 text-sm text-[#6B7280] max-w-2xl">
              {t.home.latestUpdatesSubheading}
            </p>
          </div>
          <Link
            to="/updates"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D71920] hover:text-[#B51218] whitespace-nowrap self-start sm:self-auto"
          >
            <span>{t.home.viewAllUpdates}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-[360px] bg-[#F3F5F7] border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-[360px] bg-[#F3F5F7] border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : (
          <>
            {/* Desktop Institutional Split View: Left = Announcements | Right = Upcoming Events */}
            <div className="hidden lg:grid lg:grid-cols-2 gap-6 items-stretch">
              {/* Announcements Panel */}
              <div className="bg-[#F3F5F7]/75 border border-slate-200 rounded-xl p-5 flex flex-col">
                <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#D71920] flex items-center justify-center shrink-0">
                      <Megaphone className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-heading text-base font-bold text-[#14213D]">
                      {t.home.announcementsGroup}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-[#6B7280] tabular-nums">
                    {partitioned.announcements.length}
                  </span>
                </div>

                {announcementsPreview.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center py-10 text-center text-xs text-[#6B7280]">
                    {t.home.noAnnouncementsYet}
                  </div>
                ) : (
                  <ul className="mt-3 divide-y-0 flex-1">
                    {announcementsPreview.map(renderUpdateRow)}
                  </ul>
                )}
              </div>

              {/* Upcoming Events Panel */}
              <div className="bg-[#F3F5F7]/75 border border-slate-200 rounded-xl p-5 flex flex-col">
                <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#D71920] flex items-center justify-center shrink-0">
                      <CalendarClock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-heading text-base font-bold text-[#14213D]">
                      {t.home.upcomingEventsGroup}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-[#6B7280] tabular-nums">
                    {partitioned.upcomingEvents.length}
                  </span>
                </div>

                {upcomingEventsPreview.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center py-10 text-center text-xs text-[#6B7280]">
                    {t.home.noUpcomingUpdatesYet}
                  </div>
                ) : (
                  <ul className="mt-3 divide-y-0 flex-1">
                    {upcomingEventsPreview.map(renderUpdateRow)}
                  </ul>
                )}
              </div>
            </div>

            {/* Mobile & Tablet Clean Segmented Switcher */}
            <div className="lg:hidden space-y-4">
              <div
                className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
                role="tablist"
                aria-label={t.home.latestUpdatesHeading}
              >
                {(
                  [
                    { id: 'ALL', label: t.home.allUpdatesTab },
                    { id: 'Announcement', label: t.home.announcementsGroup },
                    { id: 'UpcomingEvent', label: t.home.upcomingEventsGroup },
                  ] as const
                ).map((tab) => {
                  const active = mobileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMobileTab(tab.id)}
                      className={`flex-1 min-w-fit min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border text-center whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#14213D] text-white border-[#14213D]'
                          : 'bg-[#F3F5F7] text-[#14213D] border-slate-200 hover:bg-slate-200/70'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {mobileFilteredItems.length === 0 ? (
                <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6 text-center text-xs sm:text-sm text-[#6B7280]">
                  {mobileTab === 'UpcomingEvent'
                    ? t.home.noUpcomingUpdatesYet
                    : t.home.noAnnouncementsYet}
                </div>
              ) : (
                <ul className="bg-[#F3F5F7]/75 border border-slate-200 rounded-xl px-4 py-2">
                  {mobileFilteredItems.map((item) => {
                    const summary = pickText(item.summary, item.summaryHi);
                    const linkUrl =
                      (item.actionUrl && isSafeUrl(item.actionUrl) && item.actionUrl) ||
                      (item.attachmentUrl && isSafeUrl(item.attachmentUrl) && item.attachmentUrl) ||
                      '';
                    const isExternal = /^https?:\/\//i.test(linkUrl);

                    return (
                      <li
                        key={item.id}
                        className="py-3.5 border-b last:border-b-0 border-slate-200/80"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                          <span className="font-semibold text-[#D71920]">
                            {categoryLabel(item.category)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums font-medium text-[#14213D]">
                            {formatReadableDate(item.publishedDate, lang)}
                          </span>
                          {item.venue && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#4B5563]">
                                <MapPin className="w-3 h-3 text-[#6B7280]" aria-hidden="true" />
                                <span>{item.venue}</span>
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="mt-1 font-heading text-sm font-semibold text-[#14213D] leading-snug">
                          {pickText(item.title, item.titleHi)}
                        </h4>
                        {summary && (
                          <p className="mt-1 text-xs text-[#4B5563] line-clamp-2 leading-relaxed">
                            {summary}
                          </p>
                        )}
                        {linkUrl && (
                          <div className="mt-2">
                            {isExternal ? (
                              <a
                                href={linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:text-[#B51218] transition-colors"
                              >
                                <span>{t.updates.openLink}</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <Link
                                to={linkUrl}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:text-[#B51218] transition-colors"
                              >
                                <span>{t.updates.openLink}</span>
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </Link>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </SectionReveal>
    </section>
  );
};
