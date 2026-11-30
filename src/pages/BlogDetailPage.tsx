import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Calendar, User } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchBlogPostBySlug, fetchPublishedBlogPosts } from '../firebase/services';
import type { BlogPost } from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { applyDocumentSeoOverrides } from '../components/SeoManager';

export const BlogDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { lang, t, pickText } = useI18n();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  const loadArticle = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const [found, all] = await Promise.all([
        fetchBlogPostBySlug(slug),
        fetchPublishedBlogPosts(12),
      ]);
      setPost(found);
      if (found) {
        setRelated(all.filter((p) => p.id !== found.id).slice(0, 3));
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadArticle();
  }, [loadArticle]);

  useEffect(() => {
    if (!post) return;
    applyDocumentSeoOverrides({
      pathname: `/blog/${post.slug || post.id}`,
      lang,
      title: post.seoTitle || pickText(post.title, post.titleHi),
      description: post.seoDescription || pickText(post.excerpt, post.excerptHi),
      image: post.coverImage,
    });
  }, [post, lang, pickText]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-4">
        <div className="h-8 w-40 bg-[#F3F5F7] rounded animate-pulse" />
        <div className="h-12 w-full bg-[#F3F5F7] rounded animate-pulse" />
        <div className="h-72 w-full bg-[#F3F5F7] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-heading text-2xl font-bold text-[#14213D]">Article Not Found</h1>
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.blog.backToBlog}</span>
        </Link>
      </div>
    );
  }

  const bodyText = pickText(post.content, post.contentHi);
  const paragraphs = bodyText
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="bg-white py-10 sm:py-14">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#D71920]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.blog.backToBlog}</span>
        </Link>

        <header className="mt-6 pb-6 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#6B7280]">
            <span className="font-semibold text-[#D71920]">{post.category}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              {post.publishedDate}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              {post.readingTimeMinutes} {t.blog.minRead}
            </span>
          </div>

          <h1 className="mt-3 font-heading text-3xl sm:text-4xl font-bold text-[#14213D] leading-tight">
            {pickText(post.title, post.titleHi)}
          </h1>

          <p className="mt-3 text-base sm:text-lg text-[#6B7280] leading-relaxed">
            {pickText(post.excerpt, post.excerptHi)}
          </p>

          <div className="mt-4 flex items-center gap-2 text-xs text-[#252525]">
            <User className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
            <span>
              <strong>{post.authorName}</strong>
              {post.authorRole ? ` · ${post.authorRole}` : ''}
            </span>
          </div>
        </header>

        {post.coverImage && (
          <figure className="mt-8">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#F3F5F7] aspect-[16/9]">
              <SafeImage
                src={post.coverImage}
                alt={pickText(post.title, post.titleHi)}
                className="w-full h-full object-cover"
              />
            </div>
          </figure>
        )}

        <div className="mt-8 max-w-prose space-y-5 text-base text-[#252525] leading-[1.8]">
          {paragraphs.map((para, idx) => (
            <p
              key={idx}
              className={
                idx === 0
                  ? 'first-letter:text-4xl first-letter:font-heading first-letter:font-bold first-letter:text-[#14213D] first-letter:float-left first-letter:mr-2.5 first-letter:leading-none'
                  : ''
              }
            >
              {para}
            </p>
          ))}
        </div>

        {related.length > 0 && (
          <section className="mt-14 pt-10 border-t border-slate-200">
            <h2 className="font-heading text-xl font-bold text-[#14213D] mb-5">
              {t.blog.relatedPosts}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to={`/blog/${item.slug || item.id}`}
                  className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-4 hover:border-[#14213D] transition-colors"
                >
                  <p className="text-xs font-medium text-[#D71920]">{item.category}</p>
                  <p className="mt-1.5 font-heading text-sm font-semibold text-[#14213D] line-clamp-2">
                    {pickText(item.title, item.titleHi)}
                  </p>
                  <p className="mt-2 text-xs text-[#6B7280] tabular-nums">{item.publishedDate}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
};
