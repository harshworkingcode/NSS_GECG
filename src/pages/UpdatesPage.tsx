import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, ExternalLink, MapPin, Megaphone, Pin, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedLatestUpdates } from '../firebase/services';
import type { LatestUpdateCategory, LatestUpdateItem } from '../types/nss';
import { formatReadableDate } from '../utils/homepage';
import { isSafeUrl } from '../utils/validation';
import { DataErrorState, PaginationBar } from '../components/PageFeedback';
import { paginateList, resolveAdaptivePageSize, type NetworkConnectionLike } from '../utils/performance';

const CATEGORIES: LatestUpdateCategory[] = ['Announcement', 'UpcomingEvent'];

export const UpdatesPage: React.FC = () => {
  const { lang, t, pickText } = useI18n();
  const pageStep = useMemo(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkConnectionLike }).connection
        : undefined;
    return resolveAdaptivePageSize(10, conn);
  }, []);

  const [updates, setUpdates] = useState<LatestUpdateItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<string>('ALL');
  const [includeExpired, setIncludeExpired] = useState(false);
  const [visibleCount, setVisibleCount] = useState(pageStep);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadUpdates = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const items = await fetchPublishedLatestUpdates(100, includeExpired);
      setUpdates(items);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [includeExpired]);

  useEffect(() => {
    void loadUpdates();
  }, [loadUpdates]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return updates.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (q) {
        const hay = `${item.title} ${item.titleHi || ''} ${item.summary} ${item.summaryHi || ''} ${item.venue || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [updates, searchTerm, category]);

  const pagination = useMemo(() => paginateList(filtered, visibleCount), [filtered, visibleCount]);

  const categoryLabel = (cat: LatestUpdateCategory) => {
    if (cat === 'Announcement') return t.home.announcementsGroup;
    return t.home.upcomingEventsGroup;
  };

  const categoryIcon = (cat: LatestUpdateCategory) => {
    if (cat === 'Announcement') return Megaphone;
    return CalendarClock;
  };

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.updates.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.updates.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="space-y-3 pb-6 border-b border-slate-200">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="updates-search" className="sr-only">
                {t.updates.searchPlaceholder}
              </label>
              <input
                id="updates-search"
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setVisibleCount(pageStep);
                }}
                placeholder={t.updates.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
              />
            </div>

            <label htmlFor="updates-category" className="sr-only">
              {t.common.filter}
            </label>
            <select
              id="updates-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setVisibleCount(pageStep);
              }}
              className="px-3 py-2.5 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
            >
              <option value="ALL">{t.home.allUpdatesTab}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#6B7280] cursor-pointer">
            <input
              type="checkbox"
              checked={includeExpired}
              onChange={(e) => setIncludeExpired(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{t.updates.includeExpiredLabel}</span>
          </label>
        </div>

        {loading ? (
          <div className="mt-8 space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 bg-[#F3F5F7] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-10">
            <DataErrorState onRetry={() => void loadUpdates()} />
          </div>
        ) : pagination.visibleItems.length === 0 ? (
          <div className="mt-10 bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            {t.updates.emptyState}
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-4">
              {pagination.visibleItems.map((item) => {
                const Icon = categoryIcon(item.category);
                const linkUrl =
                  (item.actionUrl && isSafeUrl(item.actionUrl) && item.actionUrl) ||
                  (item.attachmentUrl && isSafeUrl(item.attachmentUrl) && item.attachmentUrl) ||
                  '';
                const isExternal = /^https?:\/\//i.test(linkUrl);

                return (
                  <article key={item.id} className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                      {item.pinned && (
                        <>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#D71920]">
                            <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.home.pinnedNoticeLabel}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="inline-flex items-center gap-1 font-semibold text-[#14213D]">
                        <Icon className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
                        <span>{categoryLabel(item.category)}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatReadableDate(item.publishedDate, lang)}</span>
                      {item.venue && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{item.venue}</span>
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-2 font-heading text-lg font-bold text-[#14213D]">
                      {pickText(item.title, item.titleHi)}
                    </h2>
                    <p className="mt-2 text-sm text-[#252525] leading-relaxed whitespace-pre-line">
                      {pickText(item.summary, item.summaryHi)}
                    </p>

                    {linkUrl && (
                      <div className="mt-4">
                        {isExternal ? (
                          <a
                            href={linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#14213D] text-[#14213D] text-xs font-semibold rounded-md hover:bg-[#F3F5F7] transition-colors"
                          >
                            <span>{t.updates.openLink}</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <Link
                            to={linkUrl}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#14213D] text-[#14213D] text-xs font-semibold rounded-md hover:bg-[#F3F5F7] transition-colors"
                          >
                            <span>{t.updates.openLink}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            <PaginationBar
              visibleCount={pagination.visibleCount}
              totalItems={pagination.totalItems}
              hasMore={pagination.hasMore}
              onLoadMore={() => setVisibleCount((prev) => prev + pageStep)}
            />
          </>
        )}
      </section>
    </div>
  );
};
