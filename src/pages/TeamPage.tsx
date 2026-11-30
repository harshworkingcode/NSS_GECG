import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Mail, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedTeam } from '../firebase/services';
import type { TeamMember } from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState, PaginationBar } from '../components/PageFeedback';
import { paginateList, resolveAdaptivePageSize, type NetworkConnectionLike } from '../utils/performance';

const TEAM_CATEGORIES = [
  'NSS Programme Coordinator',
  'Programme Officers',
  'NSS President',
  'NSS Vice-President',
  'NSS Secretary',
  'Joint Secretary',
  'Treasurer',
  'Media and Public Relations Team',
  'Event Management Team',
  'Other Leadership Positions',
  'Active Volunteers',
];

export const TeamPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { t } = useI18n();
  const pageStep = useMemo(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkConnectionLike }).connection
        : undefined;
    return resolveAdaptivePageSize(9, conn);
  }, []);

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(pageStep);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const list = await fetchPublishedTeam();
      setMembers(list);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const filtered = useMemo(
    () =>
      selectedCategory === 'ALL'
        ? members
        : members.filter((m) => m.category === selectedCategory),
    [members, selectedCategory]
  );

  const pagination = useMemo(() => paginateList(filtered, visibleCount), [filtered, visibleCount]);

  return (
    <div className="bg-white min-h-[70vh]">
      {!embedded && (
        <section className="bg-[#F3F5F7] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
            <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
              {t.team.pageTitle}
            </h1>
            <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.team.pageSubtitle}</p>
          </div>
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* Category Filter */}
        <div className="flex flex-wrap gap-2 pb-6 border-b border-slate-200" role="group" aria-label="Team category filter">
          <button
            type="button"
            aria-pressed={selectedCategory === 'ALL'}
            onClick={() => {
              setSelectedCategory('ALL');
              setVisibleCount(pageStep);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
              selectedCategory === 'ALL'
                ? 'bg-[#14213D] text-white border-[#14213D]'
                : 'bg-white text-[#252525] border-slate-200 hover:bg-[#F3F5F7]'
            }`}
          >
            {t.team.allCategories}
          </button>
          {TEAM_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              onClick={() => {
                setSelectedCategory(cat);
                setVisibleCount(pageStep);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#14213D] text-white border-[#14213D]'
                  : 'bg-white text-[#4B5563] border-slate-200 hover:bg-[#F3F5F7] hover:text-[#14213D]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-56 bg-[#F3F5F7] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-10">
            <DataErrorState onRetry={() => void loadTeam()} />
          </div>
        ) : pagination.visibleItems.length === 0 ? (
          <div className="mt-10 bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center">
            <Users className="w-8 h-8 text-[#14213D]/50 mx-auto mb-3" aria-hidden="true" />
            <p className="text-sm text-[#6B7280] max-w-xl mx-auto">{t.team.emptyState}</p>
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {pagination.visibleItems.map((member) => (
                <article
                  key={member.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-4"
                >
                  <div className="flex items-center gap-4">
                    <SafeImage
                      src={member.photoUrl}
                      alt={member.name}
                      fallbackLabel={member.name.slice(0, 2).toUpperCase()}
                      className="w-16 h-16 rounded-full object-cover border border-slate-200 shrink-0"
                      sizes="64px"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#D71920] truncate">{member.designation}</p>
                      <h2 className="font-heading text-lg font-semibold text-[#14213D] truncate">
                        {member.name}
                      </h2>
                      <p className="text-xs text-[#6B7280] truncate">
                        {member.department} · {member.category}
                      </p>
                    </div>
                  </div>
                  {member.bio && (
                    <p className="text-sm text-[#252525] leading-relaxed">{member.bio}</p>
                  )}
                  {member.showEmailPublicly && member.email && (
                    <a
                      href={`mailto:${member.email}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14213D] hover:text-[#D71920] mt-auto"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{member.email}</span>
                    </a>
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
