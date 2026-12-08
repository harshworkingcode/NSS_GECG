import React, { useState } from 'react';
import { CalendarClock, Megaphone, Pin, Plus, Trash2 } from 'lucide-react';
import { deleteCollectionDoc, upsertDocument } from '../../firebase/services';
import type {
  LatestUpdateCategory,
  LatestUpdateItem,
  LatestUpdatePublishStatus,
} from '../../types/nss';
import { isSafeUrl } from '../../utils/validation';
import { isLatestUpdateActive } from '../../utils/homepage';
import { AdminImageField } from './AdminImageField';

interface AdminLatestUpdatesPanelProps {
  updates: LatestUpdateItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const emptyUpdateForm = (): Omit<LatestUpdateItem, 'id' | 'createdAt' | 'updatedAt'> => ({
  category: 'Announcement',
  title: '',
  titleHi: '',
  summary: '',
  summaryHi: '',
  publishedDate: new Date().toISOString().slice(0, 10),
  expiryDate: '',
  priority: 10,
  pinned: false,
  publishStatus: 'Published',
  venue: '',
  actionUrl: '',
  attachmentUrl: '',
});

export const AdminLatestUpdatesPanel: React.FC<AdminLatestUpdatesPanelProps> = ({
  updates,
  onRefresh,
  onFeedback,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyUpdateForm());
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | LatestUpdateCategory>('ALL');
  const [saving, setSaving] = useState(false);

  const filtered = updates.filter((u) =>
    categoryFilter === 'ALL' ? true : u.category === categoryFilter
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.publishedDate.trim()) {
      onFeedback('Update title and date are required.', true);
      return;
    }
    if (form.actionUrl && !isSafeUrl(form.actionUrl)) {
      onFeedback('Action link must be a valid relative path or http(s) URL.', true);
      return;
    }
    if (form.attachmentUrl && !isSafeUrl(form.attachmentUrl)) {
      onFeedback('Attachment URL must use http(s) or a valid relative path.', true);
      return;
    }

    setSaving(true);
    try {
      await upsertDocument('latestUpdates', editingId, {
        category: form.category,
        title: form.title.trim(),
        titleHi: (form.titleHi || '').trim(),
        summary: (form.summary || '').trim(),
        summaryHi: (form.summaryHi || '').trim(),
        publishedDate: form.publishedDate.trim(),
        expiryDate: (form.expiryDate || '').trim(),
        priority: Number.isFinite(Number(form.priority)) ? Number(form.priority) : 0,
        pinned: Boolean(form.pinned),
        publishStatus: form.publishStatus,
        venue: (form.venue || '').trim(),
        actionUrl: (form.actionUrl || '').trim(),
        attachmentUrl: (form.attachmentUrl || '').trim(),
      });
      setEditingId(null);
      setForm(emptyUpdateForm());
      await onRefresh();
      onFeedback(editingId ? 'Latest update updated.' : 'Latest update created.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save update.', true);
    } finally {
      setSaving(false);
    }
  };

  const categoryIcon = (cat: LatestUpdateCategory) => {
    if (cat === 'Announcement') return Megaphone;
    return CalendarClock;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              {editingId ? 'Edit Latest Update' : 'Publish Latest Update (Homepage & /updates)'}
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Appears immediately below the Hero Slider under Announcements or Upcoming Events. Expired items auto-hide from the homepage.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyUpdateForm());
              }}
              className="text-xs font-semibold text-[#D71920] hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">Category *</label>
            <select
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as LatestUpdateCategory })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="Announcement">Announcement</option>
              <option value="UpcomingEvent">Upcoming Event</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">Publish Date *</label>
            <input
              type="date"
              value={form.publishedDate}
              onChange={(e) => setForm({ ...form, publishedDate: e.target.value })}
              required
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">
              Expiry Date (Optional Auto-Hide)
            </label>
            <input
              type="date"
              value={form.expiryDate || ''}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#14213D] mb-1">Title (English) *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              placeholder="e.g. Call for NSS Student Volunteers 2026–27"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">Title (Hindi)</label>
            <input
              type="text"
              value={form.titleHi || ''}
              onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
              placeholder="हिंदी शीर्षक (वैकल्पिक)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#14213D] mb-1">
              Summary / Details (English)
            </label>
            <textarea
              rows={2}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Concise update summary displayed on homepage..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">
              Summary (Hindi)
            </label>
            <textarea
              rows={2}
              value={form.summaryHi || ''}
              onChange={(e) => setForm({ ...form, summaryHi: e.target.value })}
              placeholder="संक्षिप्त विवरण (वैकल्पिक)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">
              Venue / Target Group (Optional)
            </label>
            <input
              type="text"
              value={form.venue || ''}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="e.g. GEC Godda Seminar Hall"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">
              Link URL (Internal e.g. /events or https://...)
            </label>
            <input
              type="text"
              value={form.actionUrl || ''}
              onChange={(e) => setForm({ ...form, actionUrl: e.target.value })}
              placeholder="/events or https://..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <AdminImageField
            label="Attachment PDF / Banner (Upload or URL)"
            value={form.attachmentUrl || ''}
            onChange={(url) => setForm({ ...form, attachmentUrl: url })}
            section="notices"
            placeholder="https://..."
            buttonLabel="Upload File"
            onFeedback={onFeedback}
          />

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">
              Priority Score (Higher Shows First)
            </label>
            <input
              type="number"
              min={0}
              max={999}
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1">Status</label>
            <select
              value={form.publishStatus}
              onChange={(e) =>
                setForm({
                  ...form,
                  publishStatus: e.target.value as LatestUpdatePublishStatus,
                })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="Published">Published</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D] cursor-pointer">
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
              />
              <span>Pin to top of section</span>
            </label>
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Saving...' : editingId ? 'Update Item' : 'Publish Update'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-base font-semibold text-[#14213D]">
            Manage Latest Updates ({filtered.length})
          </h3>
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'ALL' | LatestUpdateCategory)
            }
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">All Categories</option>
            <option value="Announcement">Announcements</option>
            <option value="UpcomingEvent">Upcoming Events</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-[#6B7280]">No updates added yet.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((item) => {
              const Icon = categoryIcon(item.category);
              const active = isLatestUpdateActive(item);
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                      <Icon className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
                      <span className="font-semibold text-[#14213D]">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.publishedDate}</span>
                      {item.expiryDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Expires {item.expiryDate}</span>
                        </>
                      )}
                      {item.pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-[#D71920]">
                            <Pin className="w-3 h-3" aria-hidden="true" /> Pinned
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          item.publishStatus === 'Published' && active
                            ? 'text-emerald-700'
                            : 'text-[#6B7280]'
                        }`}
                      >
                        {item.publishStatus}
                        {item.publishStatus === 'Published' && !active ? ' (Expired)' : ''}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-[#14213D] mt-1">{item.title}</p>
                    {item.summary && (
                      <p className="text-xs text-[#4B5563] line-clamp-2 mt-0.5">{item.summary}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setForm({
                          category: item.category,
                          title: item.title,
                          titleHi: item.titleHi || '',
                          summary: item.summary || '',
                          summaryHi: item.summaryHi || '',
                          publishedDate: item.publishedDate,
                          expiryDate: item.expiryDate || '',
                          priority: Number(item.priority || 0),
                          pinned: Boolean(item.pinned),
                          publishStatus: item.publishStatus,
                          venue: item.venue || '',
                          actionUrl: item.actionUrl || '',
                          attachmentUrl: item.attachmentUrl || '',
                        });
                      }}
                      className="text-xs font-semibold text-[#14213D] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCollectionDoc('latestUpdates', item.id);
                        await onRefresh();
                        onFeedback('Update deleted.');
                      }}
                      className="text-xs font-semibold text-[#D71920] inline-flex items-center gap-1 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
