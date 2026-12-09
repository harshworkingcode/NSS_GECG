import React, { useState } from 'react';
import { CheckCircle2, Download, Lock, Plus, Shield, Trash2 } from 'lucide-react';
import type { BackendSessionVerification } from '../../firebase/AuthContext';
import {
  assignAdminRole,
  deleteCollectionDoc,
  lookupUsersForAdmin,
  removeAdminRole,
  saveSiteContentDoc,
  updateContactMessageStatus,
  upsertDocument,
} from '../../firebase/services';
import { GALLERY_CATEGORIES } from '../../pages/GalleryPage';
import type {
  Achievement,
  AdminRoleRecord,
  BloodDonorPledge,
  CollaboratorItem,
  ContactMessage,
  GalleryAlbum,
  GalleryItem,
  HeroSlideItem,
  NoticeCategory,
  NssNotice,
  NssObjectiveItem,
  ProfessorMessageItem,
  SiteContactInfo,
  SiteLegalContent,
  SiteSettings,
  SiteStatistics,
  TeamMember,
} from '../../types/nss';
import type { AdminPermissionMap } from '../../utils/adminPermissions';
import { buildCsvContent, isSafeUrl } from '../../utils/validation';
import { NssEmblem } from '../NssEmblem';
import { DICTIONARY } from '../../i18n/dictionary';
import { AdminHomepageCmsSection } from './AdminHomepageCmsSection';
import { AdminImageField } from './AdminImageField';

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

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// GALLERY PANEL
// ============================================================================

export const AdminGalleryPanel: React.FC<{
  albums: GalleryAlbum[];
  items: GalleryItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}> = ({ albums, items, onRefresh, onFeedback }) => {
  const [albumForm, setAlbumForm] = useState({
    title: '',
    titleHi: '',
    category: GALLERY_CATEGORIES[0],
    eventDate: new Date().toISOString().slice(0, 10),
    coverImage: '',
    description: '',
    publishStatus: 'Published' as 'Published' | 'Draft',
  });
  const [itemForm, setItemForm] = useState({
    albumId: albums[0]?.id || '',
    mediaType: 'image' as 'image' | 'video',
    url: '',
    caption: '',
    captionHi: '',
    category: GALLERY_CATEGORIES[0],
    publishStatus: 'Published' as 'Published' | 'Draft',
  });

  const createAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumForm.title.trim()) {
      onFeedback('Album title is required.', true);
      return;
    }
    if (!isSafeUrl(albumForm.coverImage)) {
      onFeedback('Invalid cover image URL.', true);
      return;
    }
    try {
      const id = await upsertDocument('galleryAlbums', null, {
        ...albumForm,
        title: albumForm.title.trim(),
        titleHi: albumForm.titleHi.trim(),
        coverImage: albumForm.coverImage.trim(),
        description: albumForm.description.trim(),
      });
      await onRefresh();
      setItemForm((prev) => ({ ...prev, albumId: id }));
      setAlbumForm({ ...albumForm, title: '', titleHi: '', coverImage: '', description: '' });
      onFeedback('Gallery album created.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to create album.', true);
    }
  };

  const addMediaItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.albumId || !itemForm.url.trim() || !isSafeUrl(itemForm.url)) {
      onFeedback('Select an album and upload an image or enter a valid URL.', true);
      return;
    }
    try {
      await upsertDocument('galleryItems', null, {
        ...itemForm,
        url: itemForm.url.trim(),
        caption: itemForm.caption.trim(),
        captionHi: itemForm.captionHi.trim(),
      });
      await onRefresh();
      setItemForm({ ...itemForm, url: '', caption: '', captionHi: '' });
      onFeedback('Media item added to gallery.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to add media.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={createAlbum} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="font-heading text-base font-semibold text-[#14213D]">Create Photo Album</h3>
          <input
            type="text"
            value={albumForm.title}
            onChange={(e) => setAlbumForm({ ...albumForm, title: e.target.value })}
            placeholder="Album Title (English) *"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={albumForm.titleHi}
            onChange={(e) => setAlbumForm({ ...albumForm, titleHi: e.target.value })}
            placeholder="Album Title (Hindi)"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={albumForm.category}
              onChange={(e) => setAlbumForm({ ...albumForm, category: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="date"
              value={albumForm.eventDate}
              onChange={(e) => setAlbumForm({ ...albumForm, eventDate: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <AdminImageField
            value={albumForm.coverImage}
            onChange={(url) => setAlbumForm({ ...albumForm, coverImage: url })}
            section="gallery"
            placeholder="Cover Image URL or Upload Photo"
            onFeedback={onFeedback}
          />
          <button type="submit" className="px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md">
            Create Album
          </button>
        </form>

        <form onSubmit={addMediaItem} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="font-heading text-base font-semibold text-[#14213D]">Add Photo or YouTube Video</h3>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={itemForm.albumId}
              onChange={(e) => setItemForm({ ...itemForm, albumId: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Select Album *</option>
              {albums.map((a) => (
                <option key={a.id} value={a.id}>{a.title}</option>
              ))}
            </select>
            <select
              value={itemForm.mediaType}
              onChange={(e) => setItemForm({ ...itemForm, mediaType: e.target.value as 'image' | 'video' })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="image">Image Photo</option>
              <option value="video">YouTube Video</option>
            </select>
          </div>
          {itemForm.mediaType === 'video' ? (
            <input
              type="text"
              value={itemForm.url}
              onChange={(e) => setItemForm({ ...itemForm, url: e.target.value })}
              placeholder="YouTube URL (https://youtube.com/watch?v=...)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          ) : (
            <AdminImageField
              value={itemForm.url}
              onChange={(url) => setItemForm({ ...itemForm, url })}
              section="gallery"
              placeholder="Upload JPG/PNG/WebP Photo or paste URL *"
              onFeedback={onFeedback}
            />
          )}
          <input
            type="text"
            value={itemForm.caption}
            onChange={(e) => setItemForm({ ...itemForm, caption: e.target.value })}
            placeholder="Caption (English)"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <button type="submit" className="px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md">
            Add Media Item
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-heading text-base font-semibold text-[#14213D] mb-4">
          Albums ({albums.length}) & Media Items ({items.length})
        </h3>
        <div className="space-y-4">
          {albums.map((alb) => {
            const albItems = items.filter((it) => it.albumId === alb.id);
            return (
              <div key={alb.id} className="border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm text-[#14213D]">
                      {alb.title} · <span className="text-xs text-[#6B7280]">{alb.category} · {alb.eventDate}</span>
                    </p>
                    <p className="text-xs text-[#6B7280]">{albItems.length} media item(s)</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCollectionDoc('galleryAlbums', alb.id);
                      await onRefresh();
                      onFeedback('Album deleted.');
                    }}
                    className="text-xs font-semibold text-[#D71920] hover:underline"
                  >
                    Delete Album
                  </button>
                </div>
                {albItems.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {albItems.map((it) => (
                      <div key={it.id} className="flex items-center justify-between gap-2 bg-[#F3F5F7] px-3 py-2 rounded text-xs">
                        <span className="truncate">{it.mediaType.toUpperCase()}: {it.caption || it.url}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteCollectionDoc('galleryItems', it.id);
                            await onRefresh();
                            onFeedback('Media item deleted.');
                          }}
                          className="text-[#D71920] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// NOTICES, ACHIEVEMENTS & TEAM PANELS
// ============================================================================

export const AdminNoticesPanel: React.FC<{
  notices: NssNotice[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}> = ({ notices, onRefresh, onFeedback }) => {
  const [form, setForm] = useState({
    title: '',
    titleHi: '',
    category: 'Important' as NoticeCategory,
    content: '',
    contentHi: '',
    date: new Date().toISOString().slice(0, 10),
    attachmentUrl: '',
    attachmentLabel: '',
    pinned: false,
    publishStatus: 'Published' as 'Published' | 'Draft' | 'Archived',
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      onFeedback('Notice title and content are required.', true);
      return;
    }
    if (!isSafeUrl(form.attachmentUrl)) {
      onFeedback('Attachment URL must use http:// or https://.', true);
      return;
    }
    try {
      await upsertDocument('notices', editingId, {
        ...form,
        title: form.title.trim(),
        titleHi: form.titleHi.trim(),
        content: form.content.trim(),
        contentHi: form.contentHi.trim(),
        attachmentUrl: form.attachmentUrl.trim(),
        attachmentLabel: form.attachmentLabel.trim(),
      });
      await onRefresh();
      setEditingId(null);
      setForm({
        ...form,
        title: '',
        titleHi: '',
        content: '',
        contentHi: '',
        attachmentUrl: '',
        attachmentLabel: '',
        pinned: false,
      });
      onFeedback('Notice saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save notice.', true);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-heading text-base font-semibold text-[#14213D]">
          {editingId ? 'Edit Notice / Circular' : 'Publish New Notice / Circular'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Notice Title (English) *"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.titleHi}
            onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
            placeholder="Notice Title (Hindi)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value as NoticeCategory })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {['Important', 'Event', 'Circular', 'Instructions', 'General'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <textarea
            rows={3}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder="Notice Content (English) *"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <textarea
            rows={3}
            value={form.contentHi}
            onChange={(e) => setForm({ ...form, contentHi: e.target.value })}
            placeholder="Notice Content (Hindi)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.attachmentUrl}
            onChange={(e) => setForm({ ...form, attachmentUrl: e.target.value })}
            placeholder="PDF / Circular URL (Optional)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
              />
              Pin Notice
            </label>
            <select
              value={form.publishStatus}
              onChange={(e) =>
                setForm({ ...form, publishStatus: e.target.value as 'Published' | 'Draft' | 'Archived' })
              }
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="Published">Published</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </select>
          </div>
        </div>
        <button type="submit" className="px-5 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md">
          {editingId ? 'Update Notice' : 'Publish Notice'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {notices.map((n) => (
          <div key={n.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-[#14213D]">
                {n.pinned ? '[Pinned] ' : ''}{n.title}
              </p>
              <p className="text-xs text-[#6B7280]">{n.category} · {n.date} · {n.publishStatus}</p>
            </div>
            <div className="flex gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setEditingId(n.id);
                  setForm({
                    title: n.title,
                    titleHi: n.titleHi || '',
                    category: n.category,
                    content: n.content,
                    contentHi: n.contentHi || '',
                    date: n.date,
                    attachmentUrl: n.attachmentUrl || '',
                    attachmentLabel: n.attachmentLabel || '',
                    pinned: n.pinned,
                    publishStatus: n.publishStatus,
                  });
                }}
                className="text-[#14213D] hover:underline"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteCollectionDoc('notices', n.id);
                  await onRefresh();
                  onFeedback('Notice deleted.');
                }}
                className="text-[#D71920] hover:underline"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminAchievementsPanel: React.FC<{
  achievements: Achievement[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}> = ({ achievements, onRefresh, onFeedback }) => {
  const [form, setForm] = useState({
    title: '',
    titleHi: '',
    description: '',
    descriptionHi: '',
    date: new Date().toISOString().slice(0, 10),
    awardCategory: 'University Honour',
    recipient: '',
    associatedEvent: '',
    imageUrl: '',
    publishStatus: 'Published' as 'Published' | 'Draft',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      onFeedback('Title and description are required.', true);
      return;
    }
    if (!isSafeUrl(form.imageUrl)) {
      onFeedback('Invalid image URL.', true);
      return;
    }
    try {
      await upsertDocument('achievements', null, {
        ...form,
        title: form.title.trim(),
        titleHi: form.titleHi.trim(),
        description: form.description.trim(),
        descriptionHi: form.descriptionHi.trim(),
        recipient: form.recipient.trim(),
        associatedEvent: form.associatedEvent.trim(),
        imageUrl: form.imageUrl.trim(),
      });
      await onRefresh();
      setForm({ ...form, title: '', titleHi: '', description: '', descriptionHi: '', recipient: '', associatedEvent: '', imageUrl: '' });
      onFeedback('Achievement recorded.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save achievement.', true);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-heading text-base font-semibold text-[#14213D]">Add Verified Achievement</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Award / Recognition Title (English) *"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.titleHi}
            onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
            placeholder="Title (Hindi)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.awardCategory}
            onChange={(e) => setForm({ ...form, awardCategory: e.target.value })}
            placeholder="Award Category"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.recipient}
            onChange={(e) => setForm({ ...form, recipient: e.target.value })}
            placeholder="Recipient Name / Unit"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.imageUrl}
            onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
            placeholder="Award Photo / Certificate URL"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Description (English) *"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <textarea
            rows={2}
            value={form.descriptionHi}
            onChange={(e) => setForm({ ...form, descriptionHi: e.target.value })}
            placeholder="Description (Hindi)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <button type="submit" className="px-5 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md">
          Publish Achievement
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {achievements.map((a) => (
          <div key={a.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-[#14213D]">{a.title}</p>
              <p className="text-xs text-[#6B7280]">{a.awardCategory} · {a.date} · {a.recipient}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await deleteCollectionDoc('achievements', a.id);
                await onRefresh();
                onFeedback('Achievement deleted.');
              }}
              className="text-xs font-semibold text-[#D71920] hover:underline"
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminTeamPanel: React.FC<{
  team: TeamMember[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}> = ({ team, onRefresh, onFeedback }) => {
  const [form, setForm] = useState({
    name: '',
    designation: '',
    category: TEAM_CATEGORIES[0],
    department: '',
    bio: '',
    photoUrl: '',
    email: '',
    showEmailPublicly: false,
    displayOrder: 1,
    publishStatus: 'Published' as 'Published' | 'Hidden',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.designation.trim()) {
      onFeedback('Member name and designation are required.', true);
      return;
    }
    if (!isSafeUrl(form.photoUrl)) {
      onFeedback('Photo URL must use http:// or https://.', true);
      return;
    }
    try {
      await upsertDocument('teamMembers', null, {
        ...form,
        name: form.name.trim(),
        designation: form.designation.trim(),
        department: form.department.trim(),
        bio: form.bio.trim(),
        photoUrl: form.photoUrl.trim(),
        email: form.showEmailPublicly ? form.email.trim() : '',
        displayOrder: Number(form.displayOrder || 1),
      });
      await onRefresh();
      setForm({ ...form, name: '', designation: '', department: '', bio: '', photoUrl: '', email: '' });
      onFeedback('Team member saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save team member.', true);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-heading text-base font-semibold text-[#14213D]">Add Verified Team Member</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Full Name *"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })}
            placeholder="Designation (e.g. Programme Officer) *"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {TEAM_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            placeholder="Department"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={form.photoUrl}
            onChange={(e) => setForm({ ...form, photoUrl: e.target.value })}
            placeholder="Photo URL (Optional)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="number"
            min={1}
            value={form.displayOrder}
            onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
            placeholder="Display Order"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Institutional Email (Optional)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
            <input
              type="checkbox"
              checked={form.showEmailPublicly}
              onChange={(e) => setForm({ ...form, showEmailPublicly: e.target.checked })}
            />
            Show Email Publicly
          </label>
          <input
            type="text"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            placeholder="Short Role Bio"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md">
          <Plus className="w-4 h-4" /> Add Team Member
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {team.map((m) => (
          <div key={m.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-[#14213D]">#{m.displayOrder} {m.name} — {m.designation}</p>
              <p className="text-xs text-[#6B7280]">{m.category} · {m.department} · {m.publishStatus}</p>
            </div>
            <div className="flex gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await upsertDocument('teamMembers', m.id, {
                      publishStatus: m.publishStatus === 'Published' ? 'Hidden' : 'Published',
                    });
                    await onRefresh();
                  } catch (err) {
                    onFeedback(err instanceof Error ? err.message : 'Unable to update team member.', true);
                  }
                }}
                className="text-[#14213D] hover:underline"
              >
                {m.publishStatus === 'Published' ? 'Hide' : 'Publish'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteCollectionDoc('teamMembers', m.id);
                    await onRefresh();
                    onFeedback('Team member deleted.');
                  } catch (err) {
                    onFeedback(err instanceof Error ? err.message : 'Unable to delete team member.', true);
                  }
                }}
                className="text-[#D71920] hover:underline"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// WEBSITE CONTENT & CMS SETTINGS PANEL
// ============================================================================

export const AdminContentPanel: React.FC<{
  settings: SiteSettings;
  statistics: SiteStatistics;
  contactInfo: SiteContactInfo;
  legalContent: SiteLegalContent;
  heroSlides: HeroSlideItem[];
  objectives: NssObjectiveItem[];
  collaborators: CollaboratorItem[];
  professorMessages: ProfessorMessageItem[];
  updatedByUid: string;
  permissions?: AdminPermissionMap;
  onRefreshSiteContent: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}> = ({
  settings,
  statistics,
  contactInfo,
  legalContent,
  heroSlides,
  objectives,
  collaborators,
  professorMessages,
  updatedByUid,
  permissions,
  onRefreshSiteContent,
  onFeedback,
}) => {
  const [cmsSubTab, setCmsSubTab] = useState<'homepage' | 'settings'>('homepage');
  const [setForm, setSetForm] = useState<SiteSettings>(settings);
  const [statsForm, setStatsForm] = useState<SiteStatistics>(statistics);
  const [contactForm, setContactForm] = useState<SiteContactInfo>(contactInfo);
  const [legalForm, setLegalForm] = useState<SiteLegalContent>(legalContent);
  const [saving, setSaving] = useState(false);

  const allowHero = permissions ? permissions.hero_banner : true;
  const allowNotices = permissions ? permissions.notices : true;
  const allowObjectives = permissions ? permissions.objectives : true;
  const allowSupport = permissions ? permissions.support_contact : true;
  const allowFooter = permissions ? permissions.footer_navigation : true;
  const anySettingsCardWritable =
    allowHero || allowNotices || allowObjectives || allowSupport || allowFooter;

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anySettingsCardWritable) {
      onFeedback('All Website Settings cards are locked by Superadmin.', true);
      return;
    }
    if (allowHero && (!isSafeUrl(setForm.officialLogoUrl) || !isSafeUrl(setForm.collegeSealUrl))) {
      onFeedback('Logo URLs must use http:// or https://.', true);
      return;
    }
    setSaving(true);
    try {
      const tasks: Promise<void>[] = [];

      if (allowHero || allowNotices || allowObjectives) {
        const mergedSettings: SiteSettings = {
          ...settings,
          ...(allowHero
            ? {
                officialLogoUrl: setForm.officialLogoUrl,
                collegeSealUrl: setForm.collegeSealUrl,
                heroTitle: setForm.heroTitle,
                heroTitleHi: setForm.heroTitleHi,
                heroSubtitle: setForm.heroSubtitle,
                heroSubtitleHi: setForm.heroSubtitleHi,
              }
            : {}),
          ...(allowNotices
            ? {
                announcementText: setForm.announcementText,
                announcementTextHi: setForm.announcementTextHi,
                announcementLink: setForm.announcementLink,
                announcementActive: setForm.announcementActive,
              }
            : {}),
          ...(allowObjectives
            ? {
                aboutUnitIntro: setForm.aboutUnitIntro,
                aboutUnitIntroHi: setForm.aboutUnitIntroHi,
                aboutUnitVision: setForm.aboutUnitVision,
                aboutUnitVisionHi: setForm.aboutUnitVisionHi,
                aboutUnitMission: setForm.aboutUnitMission,
                aboutUnitMissionHi: setForm.aboutUnitMissionHi,
              }
            : {}),
        };
        tasks.push(
          saveSiteContentDoc('settings', mergedSettings as unknown as Record<string, unknown>, updatedByUid)
        );
      }

      if (allowObjectives) {
        tasks.push(
          saveSiteContentDoc('statistics', statsForm as unknown as Record<string, unknown>, updatedByUid)
        );
      }

      if (allowSupport || allowFooter) {
        const mergedContact: SiteContactInfo = {
          ...contactInfo,
          ...(allowSupport
            ? {
                officialEmail: contactForm.officialEmail,
                contactPhone: contactForm.contactPhone,
                address: contactForm.address,
                addressHi: contactForm.addressHi,
                officeHours: contactForm.officeHours,
                officeHoursHi: contactForm.officeHoursHi,
                latitude: contactForm.latitude,
                longitude: contactForm.longitude,
              }
            : {}),
          ...(allowFooter ? { socialLinks: contactForm.socialLinks } : {}),
        };
        tasks.push(
          saveSiteContentDoc('contactInfo', mergedContact as unknown as Record<string, unknown>, updatedByUid)
        );
      }

      if (allowFooter) {
        const normalizedLegal: SiteLegalContent = {
          ...legalForm,
          privacyPolicy: legalForm.privacyPolicy.trim(),
          privacyPolicyHi: legalForm.privacyPolicyHi.trim(),
          termsConditions: legalForm.termsConditions.trim(),
          termsConditionsHi: legalForm.termsConditionsHi.trim(),
          lastUpdated: legalForm.lastUpdated || new Date().toISOString().slice(0, 10),
        };
        tasks.push(
          saveSiteContentDoc('legal', normalizedLegal as unknown as Record<string, unknown>, updatedByUid)
        );
      }

      await Promise.all(tasks);
      await onRefreshSiteContent();
      onFeedback('Unlocked website CMS settings saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save CMS content.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex flex-wrap gap-1.5 bg-white border border-slate-200 p-1 rounded-lg">
        <button
          type="button"
          onClick={() => setCmsSubTab('homepage')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            cmsSubTab === 'homepage'
              ? 'bg-[#14213D] text-white'
              : 'text-[#6B7280] hover:text-[#14213D]'
          }`}
        >
          Homepage Sliders, Objectives &amp; Collaborators
        </button>
        <button
          type="button"
          onClick={() => setCmsSubTab('settings')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            cmsSubTab === 'settings'
              ? 'bg-[#14213D] text-white'
              : 'text-[#6B7280] hover:text-[#14213D]'
          }`}
        >
          Branding, Footer Contact &amp; Legal Policies
        </button>
      </div>

      {cmsSubTab === 'homepage' ? (
        <AdminHomepageCmsSection
          heroSlides={heroSlides}
          objectives={objectives}
          collaborators={collaborators}
          professorMessages={professorMessages}
          updatedByUid={updatedByUid}
          permissions={permissions}
          onRefreshSiteContent={onRefreshSiteContent}
          onFeedback={onFeedback}
        />
      ) : (
        <form onSubmit={saveAll} className="space-y-6">
      {/* 1. Official Branding & Homepage Hero Text */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-base font-semibold text-[#14213D]">
            Official Branding &amp; Homepage Hero Text
          </h3>
          {!allowHero && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Locked</span>
            </span>
          )}
        </div>
        <fieldset disabled={!allowHero} className={!allowHero ? 'opacity-60 space-y-4' : 'space-y-4'}>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3 shrink-0">
              <NssEmblem logoUrl={setForm.officialLogoUrl} size="lg" />
              {setForm.collegeSealUrl && (
                <img
                  src={setForm.collegeSealUrl}
                  alt="College crest preview"
                  className="w-12 h-12 object-contain border border-slate-200 rounded-lg p-1 bg-white"
                />
              )}
            </div>
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Official NSS Logo URL</label>
                <input
                  type="text"
                  value={setForm.officialLogoUrl || ''}
                  onChange={(e) => setSetForm({ ...setForm, officialLogoUrl: e.target.value })}
                  placeholder="/assets/aistudio/image_603871f0.png"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">GEC Godda Seal URL</label>
                <input
                  type="text"
                  value={setForm.collegeSealUrl || ''}
                  onChange={(e) => setSetForm({ ...setForm, collegeSealUrl: e.target.value })}
                  placeholder="/assets/aistudio/image_4b31e493.png"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Homepage Hero Title (English)</label>
              <input
                type="text"
                value={setForm.heroTitle || ''}
                onChange={(e) => setSetForm({ ...setForm, heroTitle: e.target.value })}
                placeholder="Leave blank to use default dictionary title"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Homepage Hero Title (Hindi)</label>
              <input
                type="text"
                value={setForm.heroTitleHi || ''}
                onChange={(e) => setSetForm({ ...setForm, heroTitleHi: e.target.value })}
                placeholder="मुख्य शीर्षक (हिंदी)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Homepage Hero Subtitle (English)</label>
              <input
                type="text"
                value={setForm.heroSubtitle || ''}
                onChange={(e) => setSetForm({ ...setForm, heroSubtitle: e.target.value })}
                placeholder="Leave blank to use default subtitle"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Homepage Hero Subtitle (Hindi)</label>
              <input
                type="text"
                value={setForm.heroSubtitleHi || ''}
                onChange={(e) => setSetForm({ ...setForm, heroSubtitleHi: e.target.value })}
                placeholder="उपशीर्षक (हिंदी)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
        </fieldset>
      </div>

      {/* 2. Homepage Announcement Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-base font-semibold text-[#14213D]">
            Top Announcement Bar (Notices &amp; Announcements)
          </h3>
          {!allowNotices && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Locked</span>
            </span>
          )}
        </div>
        <fieldset disabled={!allowNotices} className={!allowNotices ? 'opacity-60 space-y-4' : 'space-y-4'}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              value={setForm.announcementText || ''}
              onChange={(e) => setSetForm({ ...setForm, announcementText: e.target.value })}
              placeholder="Announcement Bar Text (English)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={setForm.announcementTextHi || ''}
              onChange={(e) => setSetForm({ ...setForm, announcementTextHi: e.target.value })}
              placeholder="Announcement Bar Text (Hindi)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={setForm.announcementLink || ''}
              onChange={(e) => setSetForm({ ...setForm, announcementLink: e.target.value })}
              placeholder="Announcement Link (/resources or /events)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
            <input
              type="checkbox"
              checked={setForm.announcementActive}
              onChange={(e) => setSetForm({ ...setForm, announcementActive: e.target.checked })}
            />
            Display Top Announcement Bar Publicly
          </label>
        </fieldset>
      </div>

      {/* 3. Verified Unit Statistics & About Unit Copy */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-base font-semibold text-[#14213D]">
            Verified Unit Statistics &amp; About Unit Copy
          </h3>
          {!allowObjectives && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Locked</span>
            </span>
          )}
        </div>
        <fieldset disabled={!allowObjectives} className={!allowObjectives ? 'opacity-60 space-y-4' : 'space-y-4'}>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Total Volunteers</label>
              <input
                type="number"
                min={0}
                value={statsForm.totalVolunteers}
                onChange={(e) => setStatsForm({ ...statsForm, totalVolunteers: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Total Activities</label>
              <input
                type="number"
                min={0}
                value={statsForm.totalActivities}
                onChange={(e) => setStatsForm({ ...statsForm, totalActivities: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Total Events</label>
              <input
                type="number"
                min={0}
                value={statsForm.totalEvents}
                onChange={(e) => setStatsForm({ ...statsForm, totalEvents: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Outreach Initiatives</label>
              <input
                type="number"
                min={0}
                value={statsForm.communityOutreachInitiatives}
                onChange={(e) =>
                  setStatsForm({ ...statsForm, communityOutreachInitiatives: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Blood Donation Drives</label>
              <input
                type="number"
                min={0}
                value={statsForm.bloodDonationInitiatives}
                onChange={(e) =>
                  setStatsForm({ ...statsForm, bloodDonationInitiatives: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <textarea
              rows={3}
              value={setForm.aboutUnitIntro || ''}
              onChange={(e) => setSetForm({ ...setForm, aboutUnitIntro: e.target.value })}
              placeholder="About NSS GEC Godda Intro (English)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <textarea
              rows={3}
              value={setForm.aboutUnitIntroHi || ''}
              onChange={(e) => setSetForm({ ...setForm, aboutUnitIntroHi: e.target.value })}
              placeholder="About NSS GEC Godda Intro (Hindi)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <textarea
              rows={2}
              value={setForm.aboutUnitVision || ''}
              onChange={(e) => setSetForm({ ...setForm, aboutUnitVision: e.target.value })}
              placeholder="Unit Vision (English)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <textarea
              rows={2}
              value={setForm.aboutUnitVisionHi || ''}
              onChange={(e) => setSetForm({ ...setForm, aboutUnitVisionHi: e.target.value })}
              placeholder="Unit Vision (Hindi)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </fieldset>
      </div>

      {/* 4. Institutional Contact Details & Map Coordinates */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-base font-semibold text-[#14213D]">
            Institutional Contact Details &amp; Map Coordinates
          </h3>
          {!allowSupport && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Locked</span>
            </span>
          )}
        </div>
        <fieldset disabled={!allowSupport} className={!allowSupport ? 'opacity-60 space-y-4' : 'space-y-4'}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={contactForm.officialEmail}
              onChange={(e) => setContactForm({ ...contactForm, officialEmail: e.target.value })}
              placeholder="Official NSS Email (e.g. nss@gecgodda.ac.in)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={contactForm.contactPhone}
              onChange={(e) => setContactForm({ ...contactForm, contactPhone: e.target.value })}
              placeholder="Contact Phone"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={contactForm.address}
              onChange={(e) => setContactForm({ ...contactForm, address: e.target.value })}
              placeholder="Campus Address (English)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={contactForm.addressHi}
              onChange={(e) => setContactForm({ ...contactForm, addressHi: e.target.value })}
              placeholder="Campus Address (Hindi)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={contactForm.officeHours}
              onChange={(e) => setContactForm({ ...contactForm, officeHours: e.target.value })}
              placeholder="Office Hours (English)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={contactForm.officeHoursHi}
              onChange={(e) => setContactForm({ ...contactForm, officeHoursHi: e.target.value })}
              placeholder="Office Hours (Hindi)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="number"
              step="0.0001"
              value={contactForm.latitude}
              onChange={(e) => setContactForm({ ...contactForm, latitude: Number(e.target.value) })}
              placeholder="Latitude"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="number"
              step="0.0001"
              value={contactForm.longitude}
              onChange={(e) => setContactForm({ ...contactForm, longitude: Number(e.target.value) })}
              placeholder="Longitude"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </fieldset>
      </div>

      {/* 5. Footer Social Links & Legal Policies */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Footer Social Links &amp; Legal Policies (Privacy Policy &amp; Terms)
              </h3>
              {!allowFooter && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">
              Separate paragraphs using blank lines. Rendered safely without HTML injection on /privacy and /terms.
            </p>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#14213D] mb-1">Last Updated Date</label>
            <input
              type="date"
              disabled={!allowFooter}
              value={legalForm.lastUpdated || ''}
              onChange={(e) => setLegalForm({ ...legalForm, lastUpdated: e.target.value })}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md disabled:opacity-60"
            />
          </div>
        </div>

        <fieldset disabled={!allowFooter} className={!allowFooter ? 'opacity-60 space-y-4' : 'space-y-4'}>
          <div className="pb-3 border-b border-slate-100">
            <p className="text-xs font-semibold text-[#14213D] mb-2">
              Verified Social Links (Footer &amp; Contact Page — leave blank if none)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(['instagram', 'youtube', 'linkedin', 'x', 'facebook'] as const).map((platform) => (
                <input
                  key={platform}
                  type="url"
                  value={contactForm.socialLinks?.[platform] || ''}
                  onChange={(e) =>
                    setContactForm({
                      ...contactForm,
                      socialLinks: {
                        ...(contactForm.socialLinks || {}),
                        [platform]: e.target.value,
                      },
                    })
                  }
                  placeholder={`${platform.charAt(0).toUpperCase() + platform.slice(1)} URL (https://...)`}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Privacy Policy (English)</label>
              <textarea
                rows={6}
                value={legalForm.privacyPolicy || ''}
                onChange={(e) => setLegalForm({ ...legalForm, privacyPolicy: e.target.value })}
                placeholder="Privacy Policy paragraphs in English..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Privacy Policy (Hindi)</label>
              <textarea
                rows={6}
                value={legalForm.privacyPolicyHi || ''}
                onChange={(e) => setLegalForm({ ...legalForm, privacyPolicyHi: e.target.value })}
                placeholder="गोपनीयता नीति (हिंदी)..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Terms &amp; Conditions (English)</label>
              <textarea
                rows={6}
                value={legalForm.termsConditions || ''}
                onChange={(e) => setLegalForm({ ...legalForm, termsConditions: e.target.value })}
                placeholder="Terms & Conditions paragraphs in English..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Terms &amp; Conditions (Hindi)</label>
              <textarea
                rows={6}
                value={legalForm.termsConditionsHi || ''}
                onChange={(e) => setLegalForm({ ...legalForm, termsConditionsHi: e.target.value })}
                placeholder="नियम एवं शर्तें (हिंदी)..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
        </fieldset>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving || !anySettingsCardWritable}
            className="px-6 py-2.5 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
          >
            {saving ? 'Saving CMS Content...' : 'Save Unlocked Website Content'}
          </button>
        </div>
      </div>
    </form>
      )}
    </div>
  );
};

// ============================================================================
// COMMUNICATIONS: INBOX, CONFIDENTIAL BLOOD DONORS & BROADCASTS
// ============================================================================

export const AdminCommunicationsPanel: React.FC<{
  messages: ContactMessage[];
  bloodDonors: BloodDonorPledge[];
  canExportSensitive: boolean;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}> = ({ messages, bloodDonors, canExportSensitive, onRefresh, onFeedback }) => {
  const [bloodFilter, setBloodFilter] = useState('ALL');

  const filteredDonors = bloodDonors.filter((d) =>
    bloodFilter === 'ALL' ? true : d.bloodGroup === bloodFilter
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              Confidential Blood Donor Registry ({filteredDonors.length})
            </h3>
            <p className="text-xs text-[#6B7280]">Restricted to authorized staff only; never exposed publicly.</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={bloodFilter}
              onChange={(e) => setBloodFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Blood Groups</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
            {canExportSensitive ? (
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'nss-blood-donor-registry.csv',
                    ['Name', 'Age', 'Blood Group', 'Contact', 'Email', 'Location', 'Availability'],
                    filteredDonors.map((d) => [
                      d.name,
                      d.age,
                      d.bloodGroup,
                      d.contactNumber,
                      d.email,
                      d.location,
                      d.availability,
                    ])
                  )
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#14213D] text-white text-xs font-semibold rounded-md"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-[#6B7280] bg-slate-100 px-2.5 py-1.5 rounded-md">
                Bulk Export: Admin Only
              </span>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F3F5F7] text-[#14213D]">
              <tr>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Blood Group</th>
                <th className="px-3 py-2">Age</th>
                <th className="px-3 py-2">Contact</th>
                <th className="px-3 py-2">Location & Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDonors.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-[#6B7280]">
                    No donor pledges recorded.
                  </td>
                </tr>
              ) : (
                filteredDonors.map((d) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2 font-medium text-[#14213D]">{d.name}</td>
                    <td className="px-3 py-2 font-bold text-[#D71920]">{d.bloodGroup}</td>
                    <td className="px-3 py-2 tabular-nums">{d.age}</td>
                    <td className="px-3 py-2">{d.contactNumber} · {d.email}</td>
                    <td className="px-3 py-2 text-[#6B7280]">{d.location} · {d.availability}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-heading text-base font-semibold text-[#14213D]">
          Contact Form Inquiries ({messages.length})
        </h3>
        {messages.length === 0 ? (
          <p className="text-sm text-[#6B7280]">No contact messages received yet.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {messages.map((m) => (
              <div key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-[#14213D]">{m.subject}</p>
                  <p className="text-xs text-[#6B7280]">{m.name} ({m.email})</p>
                  <p className="text-sm text-[#252525] mt-1">{m.message}</p>
                </div>
                <select
                  value={m.status}
                  onChange={async (e) => {
                    await updateContactMessageStatus(m.id, e.target.value as 'Unread' | 'Read' | 'Resolved');
                    await onRefresh();
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-md bg-white shrink-0"
                >
                  <option value="Unread">Unread</option>
                  <option value="Read">Read</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// ROLES & BILINGUAL DICTIONARY PANEL
// ============================================================================

export const AdminRolesTranslationsPanel: React.FC<{
  isSuperAdmin: boolean;
  currentUid: string;
  currentEmail: string;
  customClaimsRole: string | null;
  initialSetupLocked: boolean;
  admins: AdminRoleRecord[];
  onVerifySession: () => Promise<BackendSessionVerification>;
  onLockInitialSetup: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}> = ({
  isSuperAdmin,
  currentUid,
  currentEmail,
  customClaimsRole,
  initialSetupLocked,
  admins,
  onVerifySession,
  onLockInitialSetup,
  onRefresh,
  onFeedback,
}) => {
  const [usersList, setUsersList] = useState<{ uid: string; email: string; displayName: string; role: string }[]>([]);
  const [selectedUid, setSelectedUid] = useState('');
  const [selectedRole, setSelectedRole] = useState<'programme_officer' | 'admin' | 'super_admin'>('programme_officer');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [verifyingSession, setVerifyingSession] = useState(false);
  const [verifiedInfo, setVerifiedInfo] = useState<BackendSessionVerification | null>(null);
  const [lockingSetup, setLockingSetup] = useState(false);

  const loadSignedInUsers = async () => {
    setLoadingUsers(true);
    try {
      const list = await lookupUsersForAdmin();
      setUsersList(list);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to fetch user directory.', true);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = usersList.find((u) => u.uid === selectedUid);
    if (!target) {
      onFeedback('Select a signed-in account first.', true);
      return;
    }
    if (target.uid === currentUid) {
      onFeedback('You cannot modify your own Super Admin role from the browser.', true);
      return;
    }
    try {
      await assignAdminRole({
        targetUid: target.uid,
        email: target.email,
        role: selectedRole,
        assignedByUid: currentUid,
      });
      await onRefresh();
      await loadSignedInUsers();
      onFeedback(`Assigned ${selectedRole} role to ${target.email}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Role assignment failed.', true);
    }
  };

  const handleVerifySession = async () => {
    setVerifyingSession(true);
    try {
      const result = await onVerifySession();
      setVerifiedInfo(result);
      onFeedback(`Backend verified active Firebase ID token for ${result.email}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Session verification failed.', true);
    } finally {
      setVerifyingSession(false);
    }
  };

  const handleLockSetup = async () => {
    setLockingSetup(true);
    try {
      await onLockInitialSetup();
      onFeedback('Initial Super Admin provisioning has been permanently locked.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to lock setup.', true);
    } finally {
      setLockingSetup(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Session & Provisioning Lock Status */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              Privilege & Provisioning Security Status
            </h3>
            <p className="text-xs text-[#6B7280]">
              Verified identity: <span className="font-semibold text-[#14213D]">{currentEmail}</span> · Custom Claims Role:{' '}
              <span className="font-mono">{customClaimsRole || 'Firestore admins registry'}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={verifyingSession}
              onClick={handleVerifySession}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-xs font-semibold text-[#14213D] rounded-md hover:bg-slate-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>{verifyingSession ? 'Verifying...' : 'Verify Backend Token'}</span>
            </button>
            {isSuperAdmin && !initialSetupLocked && (
              <button
                type="button"
                disabled={lockingSetup}
                onClick={handleLockSetup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218]"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{lockingSetup ? 'Locking...' : 'Lock Initial Setup Now'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="bg-[#F3F5F7] rounded-lg p-3 border border-slate-200">
            <p className="font-semibold text-[#14213D]">Initial Provisioning Lock (`system/superAdminSetup`)</p>
            <p className={`mt-1 font-semibold ${initialSetupLocked ? 'text-emerald-700' : 'text-amber-700'}`}>
              {initialSetupLocked
                ? 'LOCKED — Initial first-admin provisioning is disabled.'
                : 'UNLOCKED — Click "Lock Initial Setup Now" to finalize.'}
            </p>
          </div>
          <div className="bg-[#F3F5F7] rounded-lg p-3 border border-slate-200">
            <p className="font-semibold text-[#14213D]">Backend ID Token Check</p>
            <p className="mt-1 text-[#6B7280] font-mono break-all">
              {verifiedInfo
                ? `Verified UID: ${verifiedInfo.uid} · Email Verified: ${String(verifiedInfo.emailVerified)} · Claims: ${verifiedInfo.customClaimsRole || 'none'}`
                : 'Click "Verify Backend Token" to validate live Firebase Admin token signature.'}
            </p>
          </div>
        </div>
      </div>

      {/* Role-Based Access Control Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="font-heading text-base font-semibold text-[#14213D]">
          Role-Based Access Control Hierarchy
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="border border-slate-200 rounded-lg p-3.5 bg-[#F3F5F7]/60">
            <p className="font-mono font-bold text-[#D71920]">super_admin</p>
            <p className="text-[#252525] mt-1">
              Full system governance: grant/revoke staff &amp; Super Admin roles, delete records, bulk PII export, full CMS control.
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5 bg-[#F3F5F7]/60">
            <p className="font-mono font-bold text-[#14213D]">admin</p>
            <p className="text-[#252525] mt-1">
              Operational unit admin: volunteer approvals, events, attendance, certificates, content CMS, PII exports. Cannot grant roles.
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5 bg-[#F3F5F7]/60">
            <p className="font-mono font-bold text-[#14213D]">programme_officer</p>
            <p className="text-[#252525] mt-1">
              Faculty staff: manage events, attendance, certificates, notices, and activities. Bulk PII CSV export and role edits disabled.
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5 bg-[#F3F5F7]/60">
            <p className="font-mono font-bold text-[#6B7280]">volunteer</p>
            <p className="text-[#252525] mt-1">
              Standard non-administrative record role with zero admin or console login access.
            </p>
          </div>
        </div>
      </div>

      {isSuperAdmin ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Staff &amp; Administrator Account Management
              </h3>
              <p className="text-xs text-[#6B7280]">
                Only the Super Admin can grant or revoke elevated roles (`super_admin`, `admin`, `programme_officer`). Users must sign in at least once and verify their email before assignment.
              </p>
            </div>
            <button
              type="button"
              onClick={loadSignedInUsers}
              disabled={loadingUsers}
              className="px-3.5 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
            >
              {loadingUsers ? 'Loading Users...' : 'Load Registered Accounts'}
            </button>
          </div>

          {usersList.length > 0 && (
            <form onSubmit={handleAssignRole} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end bg-[#F3F5F7] p-4 rounded-lg">
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Select Signed-In Account</label>
                <select
                  value={selectedUid}
                  onChange={(e) => setSelectedUid(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="">Choose account...</option>
                  {usersList
                    .filter((u) => u.uid !== currentUid)
                    .map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({u.email}) — {u.role}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Role to Assign</label>
                <select
                  value={selectedRole}
                  onChange={(e) =>
                    setSelectedRole(e.target.value as 'programme_officer' | 'admin' | 'super_admin')
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="programme_officer">programme_officer — Programme Officer</option>
                  <option value="admin">admin — Unit Administrator</option>
                  <option value="super_admin">super_admin — Super Admin</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md"
              >
                <Shield className="w-3.5 h-3.5" /> Assign Role
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-200">
            {admins.map((adm) => (
              <div key={adm.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm text-[#14213D]">
                    {adm.email}{' '}
                    {adm.uid === currentUid && (
                      <span className="ml-1.5 text-[11px] font-semibold text-emerald-700">(Current Session)</span>
                    )}
                  </p>
                  <p className="text-xs text-[#6B7280] font-mono">
                    Role: {adm.role} · UID: {adm.uid} · Assigned By: {adm.assignedBy}
                  </p>
                </div>
                {adm.uid !== currentUid && (
                  <button
                    type="button"
                    onClick={async () => {
                      await removeAdminRole(adm.uid);
                      await onRefresh();
                      onFeedback(`Revoked elevated access for ${adm.email} (reverted to volunteer).`);
                    }}
                    className="text-xs font-semibold text-[#D71920] hover:underline"
                  >
                    Revoke to Volunteer
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <p className="text-sm text-[#6B7280]">
            Administrator and Programme Officer role management is restricted exclusively to `super_admin` accounts.
          </p>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="font-heading text-base font-semibold text-[#14213D]">
          Bilingual Language Architecture (English &amp; Hindi)
        </h3>
        <p className="text-xs text-[#6B7280]">
          Dynamic CMS sections (Announcements, Activities, Events, Notices, Achievements, About Unit, Notifications) support side-by-side English and Devanagari Hindi fields in their respective editors. Static interface keys are managed cleanly via the EN/HI dictionary ({Object.keys(DICTIONARY.en).length} modules active).
        </p>
      </div>
    </div>
  );
};
