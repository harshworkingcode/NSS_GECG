import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedAchievements } from '../firebase/services';
import type { Achievement } from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState, PaginationBar } from '../components/PageFeedback';
import { paginateList, resolveAdaptivePageSize, type NetworkConnectionLike } from '../utils/performance';

export const AchievementsPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const pageStep = useMemo(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkConnectionLike }).connection
        : undefined;
    return resolveAdaptivePageSize(9, conn);
  }, []);

  const [items, setItems] = useState<Achievement[]>([]);
  const [visibleCount, setVisibleCount] = useState(pageStep);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadAchievements = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const list = await fetchPublishedAchievements();
      setItems(list);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAchievements();
  }, [loadAchievements]);

  const pagination = useMemo(() => paginateList(items, visibleCount), [items, visibleCount]);

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.achievements.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.achievements.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 bg-[#F3F5F7] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <DataErrorState onRetry={() => void loadAchievements()} />
        ) : pagination.visibleItems.length === 0 ? (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center">
            <Award className="w-8 h-8 text-[#D4A017] mx-auto mb-3" aria-hidden="true" />
            <p className="text-sm text-[#6B7280] max-w-xl mx-auto">{t.achievements.emptyState}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pagination.visibleItems.map((ach) => (
                <article key={ach.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                  {ach.imageUrl && (
                    <div className="h-48 overflow-hidden bg-[#F3F5F7]">
                      <SafeImage
                        src={ach.imageUrl}
                        alt={pickText(ach.title, ach.titleHi)}
                        className="w-full h-full object-cover"
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                    </div>
                  )}
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#92400E] font-semibold">
                      <Award className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                      <span>{ach.awardCategory}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-[#6B7280] font-normal">{ach.date}</span>
                    </div>
                    <h2 className="mt-2 font-heading text-lg font-bold text-[#14213D]">
                      {pickText(ach.title, ach.titleHi)}
                    </h2>
                    <p className="mt-2 text-sm text-[#6B7280] leading-relaxed flex-1">
                      {pickText(ach.description, ach.descriptionHi)}
                    </p>
                    {(ach.recipient || ach.associatedEvent) && (
                      <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-[#6B7280] space-y-1">
                        {ach.recipient && (
                          <p>
                            <span className="font-semibold text-[#14213D]">{t.achievements.recipient}: </span>
                            {ach.recipient}
                          </p>
                        )}
                        {ach.associatedEvent && (
                          <p>
                            <span className="font-semibold text-[#14213D]">{t.achievements.associatedEvent}: </span>
                            {ach.associatedEvent}
                          </p>
                        )}
                      </div>
                    )}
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
