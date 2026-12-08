import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Pin, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedNotices } from '../firebase/services';
import type { NoticeCategory, NssNotice } from '../types/nss';
import { isSafeUrl } from '../utils/validation';
import { DataErrorState, PaginationBar } from '../components/PageFeedback';
import { paginateList, resolveAdaptivePageSize, type NetworkConnectionLike } from '../utils/performance';

const NOTICE_CATEGORIES: NoticeCategory[] = [
  'Important',
  'Event',
  'Circular',
  'Instructions',
  'General',
];

export const NoticesPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const pageStep = useMemo(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkConnectionLike }).connection
        : undefined;
    return resolveAdaptivePageSize(8, conn);
  }, []);

  const [notices, setNotices] = useState<NssNotice[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(pageStep);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const list = await fetchPublishedNotices();
      setNotices(list);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotices();
  }, [loadNotices]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return notices.filter((n) => {
      if (category !== 'ALL' && n.category !== category) return false;
      if (q && !`${n.title} ${n.titleHi || ''} ${n.content}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notices, searchTerm, category]);

  const pagination = useMemo(() => paginateList(filtered, visibleCount), [filtered, visibleCount]);

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.notices.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.notices.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col sm:flex-row gap-3 pb-6 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="notice-search" className="sr-only">
              {t.notices.searchPlaceholder}
            </label>
            <input
              id="notice-search"
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setVisibleCount(pageStep);
              }}
              placeholder={t.notices.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
            />
          </div>
          <label htmlFor="notice-category" className="sr-only">
            {t.common.filter}
          </label>
          <select
            id="notice-category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setVisibleCount(pageStep);
            }}
            className="px-3 py-2.5 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
          >
            <option value="ALL">{t.notices.allCategories}</option>
            {NOTICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="mt-8 space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 bg-[#F3F5F7] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-10">
            <DataErrorState onRetry={() => void loadNotices()} />
          </div>
        ) : pagination.visibleItems.length === 0 ? (
          <div className="mt-10 bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            {t.notices.emptyState}
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-4">
              {pagination.visibleItems.map((notice) => (
                <article
                  key={notice.id}
                  className="bg-white border border-slate-200 rounded-xl p-6"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                    {notice.pinned && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#D71920]">
                        <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                        {t.notices.pinnedLabel}
                      </span>
                    )}
                    {notice.pinned && <span aria-hidden="true">·</span>}
                    <span className="font-semibold text-[#14213D]">{notice.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{notice.date}</span>
                  </div>

                  <h2 className="mt-2 font-heading text-lg font-bold text-[#14213D]">
                    {pickText(notice.title, notice.titleHi)}
                  </h2>
                  <p className="mt-2 text-sm text-[#252525] leading-relaxed whitespace-pre-line">
                    {pickText(notice.content, notice.contentHi)}
                  </p>

                  {notice.attachmentUrl && isSafeUrl(notice.attachmentUrl) && (
                    <div className="mt-4">
                      <a
                        href={notice.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#14213D] text-[#14213D] text-xs font-semibold rounded-md hover:bg-[#F3F5F7] transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{notice.attachmentLabel || t.notices.downloadPdf}</span>
                      </a>
                    </div>
                  )}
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
