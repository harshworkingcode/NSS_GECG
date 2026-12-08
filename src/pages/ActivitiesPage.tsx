import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, MapPin } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedActivities } from '../firebase/services';
import type { NssActivity } from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState, PaginationBar } from '../components/PageFeedback';
import { paginateList, resolveAdaptivePageSize, type NetworkConnectionLike } from '../utils/performance';

export const ACTIVITY_CATEGORIES = [
  'Blood Donation',
  'Plantation Drives',
  'Cleanliness Campaigns',
  'Health Awareness',
  'Educational Awareness',
  'Road Safety',
  'Environmental Protection',
  'Voter Awareness',
  'Yoga',
  'Community Development',
  'National Celebrations',
  'Cultural Activities',
  'Special Initiatives',
];

export const ActivitiesPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const pageStep = useMemo(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkConnectionLike }).connection
        : undefined;
    return resolveAdaptivePageSize(6, conn);
  }, []);

  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [visibleCount, setVisibleCount] = useState(pageStep);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await fetchPublishedActivities();
      setActivities(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activities.filter((act) => {
      if (category !== 'ALL' && act.category !== category) return false;
      if (dateFilter && !act.date.startsWith(dateFilter)) return false;
      if (q) {
        const hay = `${act.title} ${act.titleHi || ''} ${act.venue} ${act.shortDescription} ${act.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, searchTerm, category, dateFilter]);

  const pagination = useMemo(() => paginateList(filtered, visibleCount), [filtered, visibleCount]);

  return (
    <div className="bg-white min-h-[75vh]">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.activities.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.activities.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* Search & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-8 border-b border-slate-200">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="activity-search" className="sr-only">
              {t.activities.searchPlaceholder}
            </label>
            <input
              id="activity-search"
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setVisibleCount(pageStep);
              }}
              placeholder={t.activities.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
            />
          </div>
          <div className="md:col-span-4">
            <label htmlFor="activity-category" className="sr-only">
              {t.common.filter}
            </label>
            <select
              id="activity-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setVisibleCount(pageStep);
              }}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
            >
              <option value="ALL">{t.activities.allCategories}</option>
              {ACTIVITY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="activity-month" className="sr-only">
              Filter by Month
            </label>
            <input
              id="activity-month"
              type="month"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setVisibleCount(pageStep);
              }}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 bg-[#F3F5F7] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-10">
            <DataErrorState onRetry={() => void loadActivities()} />
          </div>
        ) : pagination.visibleItems.length === 0 ? (
          <div className="mt-10 bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            {t.activities.emptyState}
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pagination.visibleItems.map((act) => (
                <article
                  key={act.id}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  <div className="h-48 overflow-hidden bg-[#F3F5F7]">
                    <SafeImage
                      src={act.coverImage}
                      alt={pickText(act.title, act.titleHi)}
                      className="w-full h-full object-cover"
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                      <span className="font-semibold text-[#D71920]">{act.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{act.date}</span>
                    </div>
                    <h2 className="mt-2 font-heading text-lg font-semibold text-[#14213D]">
                      {pickText(act.title, act.titleHi)}
                    </h2>
                    <p className="mt-2 text-sm text-[#6B7280] line-clamp-3 flex-1">
                      {pickText(act.shortDescription, act.shortDescriptionHi)}
                    </p>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#6B7280]">
                      <span className="inline-flex items-center gap-1 truncate max-w-[60%]">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{act.venue}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        {act.participantsCount}
                      </span>
                    </div>
                    <Link
                      to={`/activities/${act.id}`}
                      className="mt-4 inline-flex items-center justify-center min-h-[38px] px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
                    >
                      {t.activities.viewDetails}
                    </Link>
                  </div>
                </article>
              ))}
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
