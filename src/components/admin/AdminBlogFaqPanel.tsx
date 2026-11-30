import React, { useMemo, useState } from 'react';
import { BookOpen, Eye, HelpCircle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { deleteCollectionDoc, upsertDocument } from '../../firebase/services';
import { BLOG_CATEGORIES } from '../../pages/BlogPage';
import { FAQ_CATEGORIES } from '../../pages/FaqPage';
import type { BlogPost, BlogPublishStatus, FaqItem } from '../../types/nss';
import { estimateReadingTimeMinutes, slugifyText } from '../../utils/store';
import { isSafeUrl } from '../../utils/validation';

interface AdminBlogFaqPanelProps {
  mode: 'blog' | 'faqs';
  blogPosts: BlogPost[];
  faqs: FaqItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export const AdminBlogFaqPanel: React.FC<AdminBlogFaqPanelProps> = ({
  mode,
  blogPosts,
  faqs,
  onRefresh,
  onFeedback,
}) => {
  // ---------------- BLOG STATE ----------------
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [blogForm, setBlogForm] = useState({
    title: '',
    titleHi: '',
    slug: '',
    category: BLOG_CATEGORIES[0],
    excerpt: '',
    excerptHi: '',
    content: '',
    contentHi: '',
    coverImage: '',
    authorName: '',
    authorRole: 'NSS Editorial Team',
    publishedDate: new Date().toISOString().slice(0, 10),
    scheduledPublishAt: '',
    seoTitle: '',
    seoDescription: '',
    publishStatus: 'Draft' as BlogPublishStatus,
    featured: false,
  });
  const [savingBlog, setSavingBlog] = useState(false);
  const [previewPost, setPreviewPost] = useState<BlogPost | null>(null);

  // ---------------- FAQ STATE ----------------
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqForm, setFaqForm] = useState({
    question: '',
    questionHi: '',
    answer: '',
    answerHi: '',
    category: FAQ_CATEGORIES[0],
    displayOrder: faqs.length + 1,
    publishStatus: 'Published' as 'Published' | 'Draft',
  });
  const [savingFaq, setSavingFaq] = useState(false);

  // ---------------- DELETE CONFIRM MODAL ----------------
  const [confirmDelete, setConfirmDelete] = useState<{
    collection: 'blogPosts' | 'faqs';
    id: string;
    label: string;
  } | null>(null);

  const computedReadTime = useMemo(
    () => estimateReadingTimeMinutes(blogForm.content),
    [blogForm.content]
  );

  const resetBlogForm = () => {
    setEditingPostId(null);
    setSlugTouched(false);
    setBlogForm({
      title: '',
      titleHi: '',
      slug: '',
      category: BLOG_CATEGORIES[0],
      excerpt: '',
      excerptHi: '',
      content: '',
      contentHi: '',
      coverImage: '',
      authorName: '',
      authorRole: 'NSS Editorial Team',
      publishedDate: new Date().toISOString().slice(0, 10),
      scheduledPublishAt: '',
      seoTitle: '',
      seoDescription: '',
      publishStatus: 'Draft',
      featured: false,
    });
  };

  const handleSaveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blogForm.title.trim() || !blogForm.content.trim() || !blogForm.authorName.trim()) {
      onFeedback('Title, article body, and author name are required.', true);
      return;
    }
    if (blogForm.coverImage && !isSafeUrl(blogForm.coverImage)) {
      onFeedback('Cover image URL must begin with http://, https://, or /assets/.', true);
      return;
    }
    if (blogForm.publishStatus === 'Scheduled' && !blogForm.scheduledPublishAt) {
      onFeedback('Select a scheduled publish date/time when status is Scheduled.', true);
      return;
    }
    const normalizedSlug = slugifyText(blogForm.slug || blogForm.title);
    const duplicate = blogPosts.find(
      (p) => p.slug === normalizedSlug && p.id !== editingPostId
    );
    if (duplicate) {
      onFeedback(`Slug "${normalizedSlug}" is already in use by another article.`, true);
      return;
    }

    setSavingBlog(true);
    try {
      await upsertDocument('blogPosts', editingPostId, {
        title: blogForm.title.trim(),
        titleHi: blogForm.titleHi.trim(),
        slug: normalizedSlug,
        category: blogForm.category,
        excerpt: (blogForm.excerpt || blogForm.content.slice(0, 180)).trim(),
        excerptHi: blogForm.excerptHi.trim(),
        content: blogForm.content.trim(),
        contentHi: blogForm.contentHi.trim(),
        coverImage: blogForm.coverImage.trim(),
        authorName: blogForm.authorName.trim(),
        authorRole: blogForm.authorRole.trim(),
        publishedDate: blogForm.publishedDate,
        scheduledPublishAt:
          blogForm.publishStatus === 'Scheduled' ? blogForm.scheduledPublishAt : '',
        readingTimeMinutes: computedReadTime,
        seoTitle: blogForm.seoTitle.trim(),
        seoDescription: blogForm.seoDescription.trim(),
        publishStatus: blogForm.publishStatus,
        featured: blogForm.featured,
      });
      await onRefresh();
      resetBlogForm();
      onFeedback(editingPostId ? 'Article updated.' : 'Article saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save article.', true);
    } finally {
      setSavingBlog(false);
    }
  };

  const resetFaqForm = () => {
    setEditingFaqId(null);
    setFaqForm({
      question: '',
      questionHi: '',
      answer: '',
      answerHi: '',
      category: FAQ_CATEGORIES[0],
      displayOrder: faqs.length + 1,
      publishStatus: 'Published',
    });
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqForm.question.trim() || !faqForm.answer.trim()) {
      onFeedback('Question and answer (English) are required.', true);
      return;
    }
    setSavingFaq(true);
    try {
      await upsertDocument('faqs', editingFaqId, {
        question: faqForm.question.trim(),
        questionHi: faqForm.questionHi.trim(),
        answer: faqForm.answer.trim(),
        answerHi: faqForm.answerHi.trim(),
        category: faqForm.category,
        displayOrder: Number(faqForm.displayOrder || 1),
        publishStatus: faqForm.publishStatus,
      });
      await onRefresh();
      resetFaqForm();
      onFeedback(editingFaqId ? 'FAQ item updated.' : 'FAQ item created.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save FAQ item.', true);
    } finally {
      setSavingFaq(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteCollectionDoc(confirmDelete.collection, confirmDelete.id);
      await onRefresh();
      onFeedback(`Deleted "${confirmDelete.label}".`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Delete failed.', true);
    } finally {
      setConfirmDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      {mode === 'blog' ? (
        <>
          <form onSubmit={handleSaveBlog} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                <h3 className="font-heading text-base font-semibold text-[#14213D]">
                  {editingPostId ? 'Edit Blog Article' : 'Create Blog Article'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#6B7280] tabular-nums">
                  Est. {computedReadTime} min read
                </span>
                {editingPostId && (
                  <button
                    type="button"
                    onClick={resetBlogForm}
                    className="text-xs font-semibold text-[#6B7280] hover:underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={blogForm.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setBlogForm((prev) => ({
                    ...prev,
                    title,
                    slug: slugTouched ? prev.slug : slugifyText(title),
                  }));
                }}
                placeholder="Article Title (English) *"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={blogForm.titleHi}
                onChange={(e) => setBlogForm({ ...blogForm, titleHi: e.target.value })}
                placeholder="Article Title (Hindi)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                required
                value={blogForm.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setBlogForm({ ...blogForm, slug: slugifyText(e.target.value) });
                }}
                placeholder="url-slug (auto-generated)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
              <select
                value={blogForm.category}
                onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {BLOG_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="text"
                required
                value={blogForm.authorName}
                onChange={(e) => setBlogForm({ ...blogForm, authorName: e.target.value })}
                placeholder="Author Name *"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={blogForm.authorRole}
                onChange={(e) => setBlogForm({ ...blogForm, authorRole: e.target.value })}
                placeholder="Author Role (e.g. Programme Officer / Volunteer)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={blogForm.coverImage}
                onChange={(e) => setBlogForm({ ...blogForm, coverImage: e.target.value })}
                placeholder="Cover Image URL (https://... or /assets/...)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  value={blogForm.publishedDate}
                  onChange={(e) => setBlogForm({ ...blogForm, publishedDate: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <select
                  value={blogForm.publishStatus}
                  onChange={(e) =>
                    setBlogForm({ ...blogForm, publishStatus: e.target.value as BlogPublishStatus })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Draft">Draft</option>
                  <option value="Published">Published</option>
                  <option value="Scheduled">Scheduled</option>
                </select>
              </div>
              {blogForm.publishStatus === 'Scheduled' && (
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">
                    Scheduled Publish Timestamp (ISO Date/Time)
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={blogForm.scheduledPublishAt}
                    onChange={(e) => setBlogForm({ ...blogForm, scheduledPublishAt: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              )}
              <textarea
                rows={2}
                value={blogForm.excerpt}
                onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                placeholder="Summary / Excerpt (English)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={2}
                value={blogForm.excerptHi}
                onChange={(e) => setBlogForm({ ...blogForm, excerptHi: e.target.value })}
                placeholder="Summary / Excerpt (Hindi)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={6}
                required
                value={blogForm.content}
                onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                placeholder="Article Content (English) — separate paragraphs with blank lines *"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={6}
                value={blogForm.contentHi}
                onChange={(e) => setBlogForm({ ...blogForm, contentHi: e.target.value })}
                placeholder="Article Content (Hindi)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={blogForm.seoTitle}
                onChange={(e) => setBlogForm({ ...blogForm, seoTitle: e.target.value })}
                placeholder="Optional SEO Meta Title"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={blogForm.seoDescription}
                onChange={(e) => setBlogForm({ ...blogForm, seoDescription: e.target.value })}
                placeholder="Optional SEO Meta Description"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
                <input
                  type="checkbox"
                  checked={blogForm.featured}
                  onChange={(e) => setBlogForm({ ...blogForm, featured: e.target.checked })}
                />
                Feature on Homepage Journal Preview
              </label>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPost({
                      id: editingPostId || 'preview',
                      slug: blogForm.slug || 'preview',
                      title: blogForm.title || 'Untitled Article',
                      titleHi: blogForm.titleHi,
                      excerpt: blogForm.excerpt,
                      excerptHi: blogForm.excerptHi,
                      content: blogForm.content,
                      contentHi: blogForm.contentHi,
                      category: blogForm.category,
                      coverImage: blogForm.coverImage,
                      authorName: blogForm.authorName || 'NSS Author',
                      authorRole: blogForm.authorRole,
                      publishedDate: blogForm.publishedDate,
                      readingTimeMinutes: computedReadTime,
                      publishStatus: blogForm.publishStatus,
                      featured: blogForm.featured,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-[#14213D] text-xs font-semibold rounded-md hover:bg-slate-50"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Preview</span>
                </button>
                <button
                  type="submit"
                  disabled={savingBlog}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{savingBlog ? 'Saving...' : editingPostId ? 'Update Article' : 'Save Article'}</span>
                </button>
              </div>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              All Blog Articles ({blogPosts.length})
            </h3>
            {blogPosts.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No blog articles published or drafted yet.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {blogPosts.map((post) => (
                  <div
                    key={post.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#14213D] truncate">{post.title}</p>
                      <p className="text-xs text-[#6B7280]">
                        {post.category} · {post.publishedDate} · {post.authorName} ·{' '}
                        <span className="font-semibold text-[#14213D]">{post.publishStatus}</span>
                        {post.featured ? ' · Featured' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewPost(post)}
                        className="text-xs font-semibold text-[#6B7280] hover:text-[#14213D]"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPostId(post.id);
                          setSlugTouched(true);
                          setBlogForm({
                            title: post.title,
                            titleHi: post.titleHi || '',
                            slug: post.slug,
                            category: post.category,
                            excerpt: post.excerpt,
                            excerptHi: post.excerptHi || '',
                            content: post.content,
                            contentHi: post.contentHi || '',
                            coverImage: post.coverImage || '',
                            authorName: post.authorName,
                            authorRole: post.authorRole || '',
                            publishedDate: post.publishedDate,
                            scheduledPublishAt: post.scheduledPublishAt || '',
                            seoTitle: post.seoTitle || '',
                            seoDescription: post.seoDescription || '',
                            publishStatus: post.publishStatus,
                            featured: post.featured,
                          });
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:underline"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            collection: 'blogPosts',
                            id: post.id,
                            label: post.title,
                          })
                        }
                        className="text-xs font-semibold text-[#D71920] hover:underline"
                        aria-label={`Delete article ${post.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <form onSubmit={handleSaveFaq} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                <h3 className="font-heading text-base font-semibold text-[#14213D]">
                  {editingFaqId ? 'Edit FAQ Item' : 'Create FAQ Item'}
                </h3>
              </div>
              {editingFaqId && (
                <button
                  type="button"
                  onClick={resetFaqForm}
                  className="text-xs font-semibold text-[#6B7280] hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={faqForm.question}
                onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                placeholder="Question (English) *"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={faqForm.questionHi}
                onChange={(e) => setFaqForm({ ...faqForm, questionHi: e.target.value })}
                placeholder="Question (Hindi)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={3}
                required
                value={faqForm.answer}
                onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                placeholder="Answer (English) *"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <textarea
                rows={3}
                value={faqForm.answerHi}
                onChange={(e) => setFaqForm({ ...faqForm, answerHi: e.target.value })}
                placeholder="Answer (Hindi)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <select
                value={faqForm.category}
                onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {FAQ_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={1}
                  value={faqForm.displayOrder}
                  onChange={(e) => setFaqForm({ ...faqForm, displayOrder: Number(e.target.value) })}
                  placeholder="Order"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <select
                  value={faqForm.publishStatus}
                  onChange={(e) =>
                    setFaqForm({ ...faqForm, publishStatus: e.target.value as 'Published' | 'Draft' })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingFaq}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingFaq ? 'Saving...' : editingFaqId ? 'Update FAQ' : 'Add FAQ Item'}</span>
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              FAQ Knowledge Base ({faqs.length})
            </h3>
            {faqs.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No FAQs added yet.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {faqs.map((item) => (
                  <div
                    key={item.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#14213D]">{item.question}</p>
                      <p className="text-xs text-[#6B7280] mt-0.5 line-clamp-2">{item.answer}</p>
                      <p className="text-[11px] text-[#6B7280] mt-1 tabular-nums">
                        Order #{item.displayOrder} · {item.category} ·{' '}
                        <span className="font-semibold text-[#14213D]">{item.publishStatus}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await upsertDocument('faqs', item.id, {
                            publishStatus: item.publishStatus === 'Published' ? 'Draft' : 'Published',
                          });
                          await onRefresh();
                          onFeedback(
                            `FAQ marked as ${item.publishStatus === 'Published' ? 'Draft' : 'Published'}.`
                          );
                        }}
                        className="text-xs font-semibold text-[#6B7280] hover:text-[#14213D]"
                      >
                        {item.publishStatus === 'Published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFaqId(item.id);
                          setFaqForm({
                            question: item.question,
                            questionHi: item.questionHi || '',
                            answer: item.answer,
                            answerHi: item.answerHi || '',
                            category: item.category,
                            displayOrder: item.displayOrder,
                            publishStatus: item.publishStatus,
                          });
                        }}
                        className="text-xs font-semibold text-[#14213D] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            collection: 'faqs',
                            id: item.id,
                            label: item.question,
                          })
                        }
                        className="text-xs font-semibold text-[#D71920] hover:underline"
                        aria-label={`Delete FAQ ${item.question}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Article Preview Modal */}
      {previewPost && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Article preview"
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto border border-slate-200 p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs font-semibold text-[#D71920] uppercase tracking-wider">
                  {previewPost.category} · {previewPost.publishStatus}
                </p>
                <h4 className="font-heading text-xl font-bold text-[#14213D] mt-1">
                  {previewPost.title}
                </h4>
                <p className="text-xs text-[#6B7280] mt-1">
                  {previewPost.authorName} · {previewPost.publishedDate} · {previewPost.readingTimeMinutes} min read
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPost(null)}
                className="p-1.5 rounded-md border border-slate-200 text-[#6B7280] hover:text-[#14213D]"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {previewPost.coverImage && isSafeUrl(previewPost.coverImage) && (
              <img
                src={previewPost.coverImage}
                alt={previewPost.title}
                className="w-full h-56 object-cover rounded-lg border border-slate-200"
              />
            )}
            <div className="space-y-3 text-sm text-[#252525] leading-relaxed">
              {(previewPost.content || '')
                .split(/\n{2,}/)
                .map((para, idx) => (
                  <p key={idx}>{para.trim()}</p>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Accessible Delete Confirmation Dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
        >
          <div className="bg-white rounded-xl max-w-sm w-full border border-slate-200 p-6 space-y-4">
            <h4 id="confirm-delete-title" className="font-heading text-base font-bold text-[#14213D]">
              Confirm Deletion
            </h4>
            <p className="text-sm text-[#6B7280]">
              Are you sure you want to permanently remove <strong className="text-[#14213D]">{confirmDelete.label}</strong>?
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-2 border border-slate-300 text-xs font-semibold text-[#14213D] rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeDelete()}
                className="px-3.5 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218]"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
