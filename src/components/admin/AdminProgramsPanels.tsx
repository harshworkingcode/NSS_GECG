import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit3, Download, Users, Check, X } from 'lucide-react';
import {
  deleteCollectionDoc,
  saveAttendanceRecord,
  upsertDocument,
} from '../../firebase/services';
import { ACTIVITY_CATEGORIES } from '../../pages/ActivitiesPage';
import type {
  AttendanceRecord,
  EventCategory,
  EventRegistration,
  NssActivity,
  NssEvent,
  PublishStatus,
  ServiceHoursRulesConfig,
  UserRole,
  VolunteerProfile,
} from '../../types/nss';
import {
  DEFAULT_SERVICE_HOURS_RULES,
  NSS_ACTIVITY_CATEGORIES,
  resolveAttendanceVerificationStatus,
} from '../../utils/hours';
import { buildCsvContent, isSafeUrl } from '../../utils/validation';

function triggerCsvDownload(filename: string, headers: string[], rows: unknown[][]) {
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
// ACTIVITIES ADMIN PANEL
// ============================================================================

interface ActivitiesPanelProps {
  activities: NssActivity[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const EMPTY_ACTIVITY_FORM = {
  title: '',
  titleHi: '',
  category: ACTIVITY_CATEGORIES[0],
  date: new Date().toISOString().slice(0, 10),
  venue: '',
  shortDescription: '',
  shortDescriptionHi: '',
  description: '',
  descriptionHi: '',
  coverImage: '',
  galleryImagesRaw: '',
  participantsCount: 0,
  organisingTeam: '',
  reportUrl: '',
  publishStatus: 'Published' as 'Published' | 'Draft',
};

export const AdminActivitiesPanel: React.FC<ActivitiesPanelProps> = ({
  activities,
  onRefresh,
  onFeedback,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_ACTIVITY_FORM);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_ACTIVITY_FORM);
    setFormOpen(true);
  };

  const openEdit = (act: NssActivity) => {
    setEditingId(act.id);
    setForm({
      title: act.title || '',
      titleHi: act.titleHi || '',
      category: act.category || ACTIVITY_CATEGORIES[0],
      date: act.date || '',
      venue: act.venue || '',
      shortDescription: act.shortDescription || '',
      shortDescriptionHi: act.shortDescriptionHi || '',
      description: act.description || '',
      descriptionHi: act.descriptionHi || '',
      coverImage: act.coverImage || '',
      galleryImagesRaw: (act.galleryImages || []).join(', '),
      participantsCount: Number(act.participantsCount || 0),
      organisingTeam: act.organisingTeam || '',
      reportUrl: act.reportUrl || '',
      publishStatus: act.publishStatus || 'Draft',
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date.trim() || !form.venue.trim() || !form.shortDescription.trim()) {
      onFeedback('Title, date, venue, and short summary are required.', true);
      return;
    }
    if (!isSafeUrl(form.coverImage) || !isSafeUrl(form.reportUrl)) {
      onFeedback('Cover image and report URLs must start with http://, https://, or /.', true);
      return;
    }
    const galleryImages = form.galleryImagesRaw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && isSafeUrl(s));

    setSaving(true);
    try {
      await upsertDocument('activities', editingId, {
        title: form.title.trim(),
        titleHi: form.titleHi.trim(),
        category: form.category,
        date: form.date,
        venue: form.venue.trim(),
        shortDescription: form.shortDescription.trim(),
        shortDescriptionHi: form.shortDescriptionHi.trim(),
        description: form.description.trim() || form.shortDescription.trim(),
        descriptionHi: form.descriptionHi.trim(),
        coverImage: form.coverImage.trim(),
        galleryImages,
        participantsCount: Number(form.participantsCount || 0),
        organisingTeam: form.organisingTeam.trim(),
        reportUrl: form.reportUrl.trim(),
        publishStatus: form.publishStatus,
      });
      await onRefresh();
      setFormOpen(false);
      onFeedback(editingId ? 'Activity updated.' : 'Activity created.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save activity.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCollectionDoc('activities', id);
      await onRefresh();
      onFeedback('Activity deleted.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to delete activity.', true);
    }
  };

  const togglePublish = async (act: NssActivity) => {
    try {
      await upsertDocument('activities', act.id, {
        publishStatus: act.publishStatus === 'Published' ? 'Draft' : 'Published',
      });
      await onRefresh();
      onFeedback('Activity visibility updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to update activity.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-lg font-semibold text-[#14213D]">Activities Management</h2>
          <p className="text-xs text-[#6B7280]">Create, edit, publish, and attach reports to unit service drives.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218]"
        >
          <Plus className="w-4 h-4" />
          <span>New Activity</span>
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              {editingId ? 'Edit Activity' : 'Create New Activity'}
            </h3>
            <button type="button" onClick={() => setFormOpen(false)} className="text-xs text-[#6B7280] hover:text-[#14213D]">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Title (English) *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Title (Hindi)</label>
              <input
                type="text"
                value={form.titleHi}
                onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {ACTIVITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Date *</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Venue *</label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Participants Count</label>
              <input
                type="number"
                min={0}
                value={form.participantsCount}
                onChange={(e) => setForm({ ...form, participantsCount: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Organising Team</label>
              <input
                type="text"
                value={form.organisingTeam}
                onChange={(e) => setForm({ ...form, organisingTeam: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Publish Status</label>
              <select
                value={form.publishStatus}
                onChange={(e) => setForm({ ...form, publishStatus: e.target.value as 'Published' | 'Draft' })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Cover Image URL</label>
              <input
                type="text"
                value={form.coverImage}
                onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Report Document URL</label>
              <input
                type="text"
                value={form.reportUrl}
                onChange={(e) => setForm({ ...form, reportUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#14213D] mb-1">
                Additional Gallery Image URLs (comma separated)
              </label>
              <input
                type="text"
                value={form.galleryImagesRaw}
                onChange={(e) => setForm({ ...form, galleryImagesRaw: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Short Description (English) *</label>
              <textarea
                rows={2}
                value={form.shortDescription}
                onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Short Description (Hindi)</label>
              <textarea
                rows={2}
                value={form.shortDescriptionHi}
                onChange={(e) => setForm({ ...form, shortDescriptionHi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Full Report Description (English)</label>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Full Report Description (Hindi)</label>
              <textarea
                rows={4}
                value={form.descriptionHi}
                onChange={(e) => setForm({ ...form, descriptionHi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold bg-[#14213D] text-white rounded-md hover:bg-[#1E3158] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Activity'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Activity</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Participants</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activities.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#6B7280]">
                    No activities added yet.
                  </td>
                </tr>
              ) : (
                activities.map((act) => (
                  <tr key={act.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-[#14213D]">{act.title}</td>
                    <td className="px-4 py-3 text-xs text-[#6B7280]">{act.category}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[#6B7280]">{act.date}</td>
                    <td className="px-4 py-3 text-xs tabular-nums">{act.participantsCount || 0}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => togglePublish(act)}
                        className={`text-xs font-semibold underline ${
                          act.publishStatus === 'Published' ? 'text-emerald-700' : 'text-[#6B7280]'
                        }`}
                      >
                        {act.publishStatus}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(act)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:underline"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(act.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EVENTS & REGISTRATIONS ADMIN PANEL
// ============================================================================

interface EventsPanelProps {
  events: NssEvent[];
  registrations: EventRegistration[];
  canExportSensitive?: boolean;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const EMPTY_EVENT_FORM = {
  title: '',
  titleHi: '',
  description: '',
  descriptionHi: '',
  category: 'Upcoming' as EventCategory,
  activityCategory: NSS_ACTIVITY_CATEGORIES[0] as string,
  allocatedHours: 4,
  maxHours: 8,
  coverImage: '',
  date: new Date().toISOString().slice(0, 10),
  startTime: '09:30',
  endTime: '13:00',
  venue: '',
  registrationDeadline: new Date().toISOString().slice(0, 10),
  registrationCapacity: 100,
  eligibility: 'All active NSS GEC Godda volunteers & students',
  organisingTeam: '',
  instructions: '',
  publishStatus: 'Published' as PublishStatus,
  registrationStatus: 'Open' as 'Open' | 'Closed' | 'Full',
  reportSummary: '',
};

export const AdminEventsPanel: React.FC<EventsPanelProps> = ({
  events,
  registrations,
  canExportSensitive = false,
  onRefresh,
  onFeedback,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_EVENT_FORM);
  const [inspectEventId, setInspectEventId] = useState<string | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_EVENT_FORM);
    setFormOpen(true);
  };

  const openEdit = (evt: NssEvent) => {
    setEditingId(evt.id);
    setForm({
      title: evt.title || '',
      titleHi: evt.titleHi || '',
      description: evt.description || '',
      descriptionHi: evt.descriptionHi || '',
      category: evt.category || 'Upcoming',
      activityCategory: evt.activityCategory || NSS_ACTIVITY_CATEGORIES[0],
      allocatedHours: Number(evt.allocatedHours || 4),
      maxHours: Number(evt.maxHours || 8),
      coverImage: evt.coverImage || '',
      date: evt.date || '',
      startTime: evt.startTime || '',
      endTime: evt.endTime || '',
      venue: evt.venue || '',
      registrationDeadline: evt.registrationDeadline || '',
      registrationCapacity: Number(evt.registrationCapacity || 100),
      eligibility: evt.eligibility || '',
      organisingTeam: evt.organisingTeam || '',
      instructions: evt.instructions || '',
      publishStatus: evt.publishStatus || 'Draft',
      registrationStatus: evt.registrationStatus || 'Open',
      reportSummary: evt.reportSummary || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date || !form.venue.trim() || !form.description.trim()) {
      onFeedback('Title, description, date, and venue are required.', true);
      return;
    }
    if (!isSafeUrl(form.coverImage)) {
      onFeedback('Cover image URL must use http:// or https://.', true);
      return;
    }
    setSaving(true);
    try {
      await upsertDocument('events', editingId, {
        ...form,
        title: form.title.trim(),
        titleHi: form.titleHi.trim(),
        description: form.description.trim(),
        descriptionHi: form.descriptionHi.trim(),
        activityCategory: form.activityCategory,
        allocatedHours: Math.max(0, Number(form.allocatedHours || 0)),
        maxHours: Math.max(Number(form.allocatedHours || 0), Number(form.maxHours || 0)),
        venue: form.venue.trim(),
        coverImage: form.coverImage.trim(),
        registrationCapacity: Number(form.registrationCapacity || 0),
        eligibility: form.eligibility.trim(),
        organisingTeam: form.organisingTeam.trim(),
        instructions: form.instructions.trim(),
        reportSummary: form.reportSummary.trim(),
      });
      await onRefresh();
      setFormOpen(false);
      onFeedback(editingId ? 'Event updated.' : 'Event created.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save event.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCollectionDoc('events', id);
      await onRefresh();
      onFeedback('Event deleted.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to delete event.', true);
    }
  };

  const inspectedRegs = useMemo(
    () =>
      inspectEventId
        ? registrations.filter((r) => r.eventId === inspectEventId && r.status === 'Registered')
        : [],
    [inspectEventId, registrations]
  );

  const inspectedEvent = events.find((e) => e.id === inspectEventId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-lg font-semibold text-[#14213D]">Events & Participant Registrations</h2>
          <p className="text-xs text-[#6B7280]">Manage event schedules, deadlines, registration lists, and CSV exports.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218]"
        >
          <Plus className="w-4 h-4" />
          <span>New Event</span>
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-heading text-base font-semibold text-[#14213D]">
              {editingId ? 'Edit Event' : 'Create New Event'}
            </h3>
            <button type="button" onClick={() => setFormOpen(false)} className="text-xs text-[#6B7280]">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Event Title (English) *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Event Title (Hindi)</label>
              <input
                type="text"
                value={form.titleHi}
                onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Timeline Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">NSS Activity Category</label>
              <select
                value={form.activityCategory}
                onChange={(e) => setForm({ ...form, activityCategory: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {NSS_ACTIVITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">
                Default / Max Service Hours
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0.5}
                  max={120}
                  step={0.5}
                  value={form.allocatedHours}
                  onChange={(e) => setForm({ ...form, allocatedHours: Number(e.target.value) })}
                  placeholder="Default hrs"
                  title="Default allocated hours"
                  className="w-1/2 px-2 py-2 text-sm border border-slate-300 rounded-md"
                />
                <input
                  type="number"
                  min={1}
                  max={120}
                  step={0.5}
                  value={form.maxHours}
                  onChange={(e) => setForm({ ...form, maxHours: Number(e.target.value) })}
                  placeholder="Max hrs"
                  title="Max cap hours"
                  className="w-1/2 px-2 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Event Date *</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Start / End Time</label>
              <div className="flex gap-2">
                <input
                  type="time"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className="w-1/2 px-2 py-2 text-sm border border-slate-300 rounded-md"
                />
                <input
                  type="time"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  className="w-1/2 px-2 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Registration Deadline</label>
              <input
                type="date"
                value={form.registrationDeadline}
                onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Venue *</label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Capacity</label>
              <input
                type="number"
                min={1}
                value={form.registrationCapacity}
                onChange={(e) => setForm({ ...form, registrationCapacity: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Registration Status</label>
              <select
                value={form.registrationStatus}
                onChange={(e) =>
                  setForm({ ...form, registrationStatus: e.target.value as 'Open' | 'Closed' | 'Full' })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="Open">Open</option>
                <option value="Closed">Closed</option>
                <option value="Full">Full</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Publish Status</label>
              <select
                value={form.publishStatus}
                onChange={(e) => setForm({ ...form, publishStatus: e.target.value as PublishStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Organising Team</label>
              <input
                type="text"
                value={form.organisingTeam}
                onChange={(e) => setForm({ ...form, organisingTeam: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Cover Image URL</label>
              <input
                type="text"
                value={form.coverImage}
                onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Description (English) *</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Description (Hindi)</label>
                <textarea
                  rows={3}
                  value={form.descriptionHi}
                  onChange={(e) => setForm({ ...form, descriptionHi: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Eligibility & Instructions</label>
                <input
                  type="text"
                  value={form.eligibility}
                  onChange={(e) => setForm({ ...form, eligibility: e.target.value })}
                  placeholder="Eligibility"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md mb-2"
                />
                <textarea
                  rows={2}
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  placeholder="Instructions for participants"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Completed Event Report Summary</label>
                <textarea
                  rows={3}
                  value={form.reportSummary}
                  onChange={(e) => setForm({ ...form, reportSummary: e.target.value })}
                  placeholder="Summary after completion..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold bg-[#14213D] text-white rounded-md hover:bg-[#1E3158]"
            >
              {saving ? 'Saving...' : 'Save Event'}
            </button>
          </div>
        </form>
      )}

      {inspectEventId && inspectedEvent && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Registered Participants: {inspectedEvent.title}
              </h3>
              <p className="text-xs text-[#6B7280] tabular-nums">
                {inspectedRegs.length} Registered · Capacity {inspectedEvent.registrationCapacity}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    `event-participants-${inspectedEvent.id}.csv`,
                    canExportSensitive
                      ? ['Event', 'Volunteer ID', 'Name', 'Department', 'Email', 'Status']
                      : ['Event', 'Volunteer ID', 'Name', 'Department', 'Status'],
                    inspectedRegs.map((r) =>
                      canExportSensitive
                        ? [
                            r.eventTitle,
                            r.volunteerId || '',
                            r.volunteerName,
                            r.department || '',
                            r.email,
                            r.status,
                          ]
                        : [
                            r.eventTitle,
                            r.volunteerId || '',
                            r.volunteerName,
                            r.department || '',
                            r.status,
                          ]
                    )
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#14213D] text-white rounded-md"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => setInspectEventId(null)}
                className="text-xs font-semibold text-[#6B7280] hover:text-[#14213D]"
              >
                Close
              </button>
            </div>
          </div>
          {inspectedRegs.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No volunteers have registered for this event yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F3F5F7] text-[#14213D]">
                  <tr>
                    <th className="px-3 py-2">Volunteer ID</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Department</th>
                    <th className="px-3 py-2">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspectedRegs.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-mono">{r.volunteerId || 'Pending Link'}</td>
                      <td className="px-3 py-2 font-medium text-[#14213D]">{r.volunteerName}</td>
                      <td className="px-3 py-2 text-[#6B7280]">{r.department || '-'}</td>
                      <td className="px-3 py-2 text-[#6B7280]">{r.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Event Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date & Venue</th>
                <th className="px-4 py-3">Registrations</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#6B7280]">
                    No events created yet.
                  </td>
                </tr>
              ) : (
                events.map((evt) => {
                  const regCount = registrations.filter(
                    (r) => r.eventId === evt.id && r.status === 'Registered'
                  ).length;
                  return (
                    <tr key={evt.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-[#14213D]">{evt.title}</td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">{evt.category}</td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">
                        {evt.date} · {evt.venue}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <button
                          type="button"
                          onClick={() => setInspectEventId(evt.id)}
                          className="inline-flex items-center gap-1 font-semibold text-[#14213D] underline"
                        >
                          <Users className="w-3.5 h-3.5" /> {regCount} / {evt.registrationCapacity}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {evt.publishStatus} · {evt.registrationStatus}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openEdit(evt)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:underline"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(evt.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// ATTENDANCE MANAGEMENT PANEL
// ============================================================================

interface AttendancePanelProps {
  events: NssEvent[];
  registrations: EventRegistration[];
  volunteers: VolunteerProfile[];
  attendance: AttendanceRecord[];
  serviceHoursRules?: ServiceHoursRulesConfig;
  markedByUid: string;
  actorEmail?: string;
  actorRole?: UserRole;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export const AdminAttendancePanel: React.FC<AttendancePanelProps> = ({
  events,
  registrations,
  volunteers,
  attendance,
  serviceHoursRules = DEFAULT_SERVICE_HOURS_RULES,
  markedByUid,
  actorEmail = '',
  actorRole = 'programme_officer',
  onRefresh,
  onFeedback,
}) => {
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id || '');
  const selectedEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const [defaultHours, setDefaultHours] = useState<number>(
    selectedEvent?.allocatedHours || serviceHoursRules.defaultEventHours || 4
  );
  const [correctionReason, setCorrectionReason] = useState('');
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [manualVolunteerId, setManualVolunteerId] = useState<string>('');

  const handleSelectEvent = (nextId: string) => {
    setSelectedEventId(nextId);
    const evt = events.find((e) => e.id === nextId);
    setDefaultHours(evt?.allocatedHours || serviceHoursRules.defaultEventHours || 4);
  };

  const eventRoster = useMemo(() => {
    if (!selectedEvent) return [];
    const regMap = new Map<string, { uid: string; volunteerId: string; name: string }>();

    registrations
      .filter((r) => r.eventId === selectedEvent.id && r.status === 'Registered')
      .forEach((r) => {
        regMap.set(r.uid, {
          uid: r.uid,
          volunteerId: r.volunteerId || '',
          name: r.volunteerName,
        });
      });

    attendance
      .filter((a) => a.eventId === selectedEvent.id)
      .forEach((a) => {
        if (!regMap.has(a.uid)) {
          regMap.set(a.uid, {
            uid: a.uid,
            volunteerId: a.volunteerId || '',
            name: a.volunteerName,
          });
        }
      });

    return Array.from(regMap.values());
  }, [selectedEvent, registrations, attendance]);

  const getAttRecord = (uid: string) =>
    attendance.find((a) => a.eventId === selectedEvent?.id && a.uid === uid);

  const handleMark = async (
    participant: { uid: string; volunteerId: string; name: string },
    status: 'Present' | 'Absent' | 'Excused',
    hours: number
  ) => {
    if (!selectedEvent) return;
    setSavingUid(participant.uid);
    try {
      const matchedVolunteer = volunteers.find(
        (v) =>
          (v.uid && v.uid === participant.uid) ||
          (participant.volunteerId && v.volunteerId === participant.volunteerId) ||
          v.volunteerId === participant.uid
      );
      const saved = await saveAttendanceRecord({
        eventId: selectedEvent.id,
        eventTitle: selectedEvent.title,
        eventCategory: selectedEvent.activityCategory,
        eventDate: selectedEvent.date,
        uid: participant.uid,
        volunteerId: participant.volunteerId,
        volunteerName: participant.name,
        status,
        hoursCredited: status === 'Present' || serviceHoursRules.eligibleStatuses.includes(status) ? hours : 0,
        markedBy: markedByUid,
        actorUid: markedByUid,
        actorEmail,
        actorRole,
        correctionReason: correctionReason.trim() || undefined,
        volunteer: matchedVolunteer,
        event: selectedEvent,
        rules: serviceHoursRules,
        allAttendance: attendance,
      });
      await onRefresh();
      setCorrectionReason('');
      onFeedback(
        `Attendance saved for ${participant.name} (${status} · ${saved.verificationStatus || 'Approved'}).`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save attendance.', true);
    } finally {
      setSavingUid(null);
    }
  };

  const handleAddWalkInVolunteer = async () => {
    if (!selectedEvent || !manualVolunteerId) return;
    const vol = volunteers.find((v) => v.id === manualVolunteerId);
    if (!vol) return;
    const uidKey = vol.uid || vol.volunteerId;
    await handleMark(
      { uid: uidKey, volunteerId: vol.volunteerId, name: vol.fullName },
      'Present',
      defaultHours
    );
    setManualVolunteerId('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-lg font-semibold text-[#14213D]">Attendance & Service Hours</h2>
          <p className="text-xs text-[#6B7280]">
            Mark attendance for registered or walk-in NSS volunteers.{' '}
            {serviceHoursRules.requireApproval
              ? 'New entries start as Pending until approved under Service Hours & Rules.'
              : 'Entries auto-approve per active unit rules.'}
          </p>
        </div>
        {selectedEvent && (
          <button
            type="button"
            onClick={() =>
              triggerCsvDownload(
                `attendance-${selectedEvent.id}.csv`,
                ['Event', 'Date', 'Volunteer ID', 'Name', 'Status', 'Verification', 'Hours Credited'],
                attendance
                  .filter((a) => a.eventId === selectedEvent.id)
                  .map((a) => [
                    a.eventTitle,
                    a.eventDate,
                    a.volunteerId || '',
                    a.volunteerName,
                    a.status,
                    resolveAttendanceVerificationStatus(a),
                    a.hoursCredited,
                  ])
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
          >
            <Download className="w-3.5 h-3.5" /> Export Attendance CSV
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-[#14213D] mb-1">Select Event</label>
          <select
            value={selectedEvent?.id || ''}
            onChange={(e) => handleSelectEvent(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {events.length === 0 && <option value="">No events available</option>}
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.title} ({evt.date})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#14213D] mb-1">
            Hours to Record (Cap: {selectedEvent?.maxHours || serviceHoursRules.maxHoursPerEvent} hrs)
          </label>
          <input
            type="number"
            min={0}
            max={selectedEvent?.maxHours || serviceHoursRules.maxHoursPerEvent}
            step={serviceHoursRules.allowPartialHours ? 0.5 : 1}
            value={defaultHours}
            onChange={(e) => setDefaultHours(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#14213D] mb-1">
            Correction Reason (if modifying Approved entry)
          </label>
          <input
            type="text"
            value={correctionReason}
            onChange={(e) => setCorrectionReason(e.target.value)}
            placeholder="Optional unless editing Approved mark"
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#14213D] mb-1">Add Approved Volunteer (Walk-in)</label>
          <div className="flex gap-2">
            <select
              value={manualVolunteerId}
              onChange={(e) => setManualVolunteerId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="">Select volunteer...</option>
              {volunteers
                .filter((v) => v.membershipStatus === 'Active')
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.fullName} ({v.volunteerId})
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={handleAddWalkInVolunteer}
              disabled={!manualVolunteerId || !selectedEvent}
              className="px-3 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md disabled:opacity-50 shrink-0"
            >
              Add Present
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Volunteer ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Attendance</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Hours</th>
                <th className="px-4 py-3 text-right">Mark Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {!selectedEvent || eventRoster.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#6B7280]">
                    No registered or logged participants for this event yet.
                  </td>
                </tr>
              ) : (
                eventRoster.map((p) => {
                  const rec = getAttRecord(p.uid);
                  const verStatus = rec ? resolveAttendanceVerificationStatus(rec) : null;
                  return (
                    <tr key={p.uid}>
                      <td className="px-4 py-3 font-mono text-xs">{p.volunteerId || p.uid.slice(0, 10)}</td>
                      <td className="px-4 py-3 font-medium text-[#14213D]">{p.name}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {rec ? rec.status : 'Not Marked'}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {verStatus ? (
                          <span
                            className={`inline-flex px-2 py-0.5 rounded ${
                              verStatus === 'Approved'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : verStatus === 'Rejected'
                                  ? 'bg-red-50 text-[#D71920] border border-red-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {verStatus}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {rec ? `${rec.hoursCredited} hrs` : '-'}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={savingUid === p.uid}
                          onClick={() => handleMark(p, 'Present', defaultHours)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800"
                        >
                          <Check className="w-3 h-3" /> Present
                        </button>
                        <button
                          type="button"
                          disabled={savingUid === p.uid}
                          onClick={() => handleMark(p, 'Absent', 0)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-slate-200 text-[#252525] rounded hover:bg-slate-300"
                        >
                          <X className="w-3 h-3" /> Absent
                        </button>
                        <button
                          type="button"
                          disabled={savingUid === p.uid}
                          onClick={() => handleMark(p, 'Excused', 0)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-300 text-[#14213D] rounded hover:bg-slate-100"
                        >
                          Excused
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
