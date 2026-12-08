import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedFaqs } from '../firebase/services';
import type { FaqItem } from '../types/nss';
import { filterAndSearchFaqs } from '../utils/store';
import { AccordionItem } from '../components/MotionPrimitives';
import { DataErrorState } from '../components/PageFeedback';

export const FAQ_CATEGORIES = [
  'Volunteer Membership',
  'Events & Attendance',
  'Certificates',
  'Blood Donation',
  'Merchandise & Orders',
];

export const FaqPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadFaqs = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const list = await fetchPublishedFaqs(100);
      setFaqs(list);
      if (list.length > 0) setOpenId(list[0].id);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFaqs();
  }, [loadFaqs]);

  const filtered = useMemo(
    () => filterAndSearchFaqs(faqs, { category, search }),
    [faqs, category, search]
  );

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-[#14213D] text-white py-12 border-b border-[#1E3158]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white">
            {t.faqs.pageTitle}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-2xl">
            {t.faqs.pageSubtitle}
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 p-1 bg-[#F3F5F7] rounded-lg">
            <button
              type="button"
              onClick={() => setCategory('ALL')}
              className={`flex-auto sm:flex-initial min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap text-center cursor-pointer ${
                category === 'ALL'
                  ? 'bg-white text-[#14213D] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#14213D]'
              }`}
            >
              {t.faqs.allCategories}
            </button>
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`flex-auto sm:flex-initial min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap text-center cursor-pointer ${
                  category === cat
                    ? 'bg-white text-[#14213D] shadow-xs'
                    : 'text-[#6B7280] hover:text-[#14213D]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.faqs.searchPlaceholder}
              aria-label={t.faqs.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-16 bg-[#F3F5F7] border border-slate-200 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <DataErrorState onRetry={() => void loadFaqs()} />
        ) : filtered.length === 0 ? (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            {t.faqs.emptyState}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filtered.map((item) => (
              <AccordionItem
                key={item.id}
                id={item.id}
                category={item.category}
                question={pickText(item.question, item.questionHi)}
                answer={pickText(item.answer, item.answerHi)}
                open={openId === item.id}
                onToggle={() => setOpenId(openId === item.id ? null : item.id)}
              />
            ))}
          </div>
        )}

        <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm font-medium text-[#14213D]">{t.faqs.stillHaveQuestions}</p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] whitespace-nowrap self-start sm:self-center"
          >
            <span>{t.faqs.contactSupport}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
};
