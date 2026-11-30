import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchPublishedBlogPosts } from '../firebase/services';
import type { BlogPost } from '../types/nss';
import { filterAndSearchBlogPosts } from '../utils/store';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState } from '../components/PageFeedback';

export const BLOG_CATEGORIES = [
  'Community Impact',
  'Special Camps',
  'Campus Sustainability',
  'Volunteer Voices',
  'Health & Literacy',
];

export const BlogPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const list = await fetchPublishedBlogPosts(80);
      setPosts(list);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const filtered = useMemo(
    () => filterAndSearchBlogPosts(posts, { category, search }),
    [posts, category, search]
  );

  const leadPost = useMemo(
    () => filtered.find((p) => p.featured) || filtered[0] || null,
    [filtered]
  );
  const secondaryPosts = useMemo(
    () => (leadPost ? filtered.filter((p) => p.id !== leadPost.id) : filtered),
    [filtered, leadPost]
  );

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-[#14213D] text-white py-12 border-b border-[#1E3158]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white">
            {t.blog.pageTitle}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-2xl">
            {t.blog.pageSubtitle}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 p-1 bg-[#F3F5F7] rounded-lg">
            <button
              type="button"
              onClick={() => setCategory('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                category === 'ALL'
                  ? 'bg-white text-[#14213D] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#14213D]'
              }`}
            >
              {t.blog.allCategories}
            </button>
            {BLOG_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-white text-[#14213D] shadow-xs'
                    : 'text-[#6B7280] hover:text-[#14213D]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.blog.searchPlaceholder}
              aria-label={t.blog.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#14213D]"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 bg-[#F3F5F7] border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <DataErrorState onRetry={() => void loadPosts()} />
        ) : filtered.length === 0 ? (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            {t.blog.emptyState}
          </div>
        ) : (
          <div className="space-y-10">
            {leadPost && (
              <article className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                {leadPost.coverImage && (
                  <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:h-full bg-[#F3F5F7]">
                    <SafeImage
                      src={leadPost.coverImage}
                      alt={pickText(leadPost.title, leadPost.titleHi)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className={`${leadPost.coverImage ? 'lg:col-span-6' : 'lg:col-span-12'} p-6 sm:p-8 flex flex-col justify-between`}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                      <span className="font-semibold text-[#D71920]">{leadPost.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{leadPost.publishedDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{leadPost.readingTimeMinutes} {t.blog.minRead}</span>
                    </div>
                    <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-bold text-[#14213D] leading-snug">
                      {pickText(leadPost.title, leadPost.titleHi)}
                    </h2>
                    <p className="mt-3 text-sm sm:text-base text-[#6B7280] leading-relaxed">
                      {pickText(leadPost.excerpt, leadPost.excerptHi)}
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-[#6B7280]">
                    <span>
                      {t.blog.byAuthor} <strong className="text-[#14213D]">{leadPost.authorName}</strong>
                    </span>
                    <Link
                      to={`/blog/${leadPost.slug || leadPost.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D71920] hover:text-[#B51218]"
                    >
                      <span>{t.common.readMore}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {secondaryPosts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {secondaryPosts.map((post) => (
                  <article
                    key={post.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                  >
                    {post.coverImage && (
                      <div className="aspect-[16/10] bg-[#F3F5F7] overflow-hidden">
                        <SafeImage
                          src={post.coverImage}
                          alt={pickText(post.title, post.titleHi)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                        <BookOpen className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
                        <span className="font-medium text-[#14213D]">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{post.readingTimeMinutes} {t.blog.minRead}</span>
                      </div>
                      <h3 className="mt-2 font-heading text-lg font-semibold text-[#14213D] line-clamp-2">
                        {pickText(post.title, post.titleHi)}
                      </h3>
                      <p className="mt-2 text-sm text-[#6B7280] line-clamp-3 flex-1">
                        {pickText(post.excerpt, post.excerptHi)}
                      </p>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#6B7280]">
                        <span className="tabular-nums">{post.publishedDate}</span>
                        <Link
                          to={`/blog/${post.slug || post.id}`}
                          className="font-semibold text-[#14213D] hover:text-[#D71920]"
                        >
                          {t.common.readMore}
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
