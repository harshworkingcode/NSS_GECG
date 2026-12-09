import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Image as ImageIcon, Lock, Plus, Save, Trash2 } from 'lucide-react';
import { saveSiteContentDoc } from '../../firebase/services';
import type {
  CollaboratorItem,
  HeroSlideItem,
  NssObjectiveItem,
  ObjectiveIconKey,
  ProfessorMessageItem,
  VoiceContributorType,
} from '../../types/nss';
import type { AdminPermissionMap } from '../../utils/adminPermissions';
import { isSafeUrl } from '../../utils/validation';
import { reorderListItem } from '../../utils/homepage';
import { AdminImageField } from './AdminImageField';

interface AdminHomepageCmsSectionProps {
  heroSlides: HeroSlideItem[];
  objectives: NssObjectiveItem[];
  collaborators: CollaboratorItem[];
  professorMessages: ProfessorMessageItem[];
  updatedByUid: string;
  permissions?: AdminPermissionMap;
  onRefreshSiteContent: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const OBJECTIVE_ICONS: ObjectiveIconKey[] = [
  'community',
  'needs',
  'civic',
  'knowledge',
  'leadership',
  'democracy',
  'outreach',
];

const CONTRIBUTOR_TYPES: { value: VoiceContributorType; label: string }[] = [
  { value: 'Faculty', label: 'Faculty Member' },
  { value: 'Programme Officer', label: 'NSS Programme Officer' },
  { value: 'Volunteer', label: 'NSS Volunteer / Alumni' },
  { value: 'Office Bearer', label: 'NSS Office Bearer' },
];

export const AdminHomepageCmsSection: React.FC<AdminHomepageCmsSectionProps> = ({
  heroSlides,
  objectives,
  collaborators,
  professorMessages,
  updatedByUid,
  permissions,
  onRefreshSiteContent,
  onFeedback,
}) => {
  const heroLocked = permissions ? !permissions.hero_banner : false;
  const objectivesLocked = permissions ? !permissions.objectives : false;
  const [slides, setSlides] = useState<HeroSlideItem[]>(heroSlides);
  const [objList, setObjList] = useState<NssObjectiveItem[]>(objectives);
  const [collabList, setCollabList] = useState<CollaboratorItem[]>(collaborators);
  const [voiceList, setVoiceList] = useState<ProfessorMessageItem[]>(professorMessages);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [newSlide, setNewSlide] = useState({
    imageUrl: '',
    altText: '',
    altTextHi: '',
    focalPoint: 'center' as 'center' | 'top',
  });

  const [newObjective, setNewObjective] = useState({
    icon: 'community' as ObjectiveIconKey,
    title: '',
    titleHi: '',
    description: '',
    descriptionHi: '',
    imageUrl: '',
  });

  const [newCollab, setNewCollab] = useState({
    name: '',
    nameHi: '',
    logoUrl: '',
    websiteUrl: '',
    description: '',
    descriptionHi: '',
  });

  const [newVoice, setNewVoice] = useState({
    fullName: '',
    designation: '',
    designationHi: '',
    contributorType: 'Faculty' as VoiceContributorType,
    department: '',
    departmentHi: '',
    photoUrl: '',
    quote: '',
    quoteHi: '',
    consentApproved: false,
  });

  const saveSlides = async (nextSlides: HeroSlideItem[]) => {
    for (const s of nextSlides) {
      if (!s.imageUrl.trim() || !isSafeUrl(s.imageUrl)) {
        onFeedback('All hero slide image URLs must be valid relative paths or http(s) URLs.', true);
        return;
      }
    }
    setSavingKey('heroSlides');
    try {
      await saveSiteContentDoc('heroSlides', { slides: nextSlides }, updatedByUid);
      await onRefreshSiteContent();
      onFeedback('Hero image slider saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save hero slider.', true);
    } finally {
      setSavingKey(null);
    }
  };

  const saveObjectives = async (nextList: NssObjectiveItem[]) => {
    for (const o of nextList) {
      if (o.imageUrl && !isSafeUrl(o.imageUrl)) {
        onFeedback('Custom objective illustration URL must use http(s) or a valid local path.', true);
        return;
      }
    }
    setSavingKey('objectives');
    try {
      await saveSiteContentDoc('objectives', { items: nextList }, updatedByUid);
      await onRefreshSiteContent();
      onFeedback('Our Objectives updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save objectives.', true);
    } finally {
      setSavingKey(null);
    }
  };

  const saveCollaborators = async (nextList: CollaboratorItem[]) => {
    for (const c of nextList) {
      if (!c.name.trim() || !isSafeUrl(c.logoUrl) || !isSafeUrl(c.websiteUrl)) {
        onFeedback('Collaborator logo and website URLs must be valid http(s) links.', true);
        return;
      }
    }
    setSavingKey('collaborators');
    try {
      await saveSiteContentDoc('collaborators', { items: nextList }, updatedByUid);
      await onRefreshSiteContent();
      onFeedback('Collaborators list saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save collaborators.', true);
    } finally {
      setSavingKey(null);
    }
  };

  const saveVoices = async (nextList: ProfessorMessageItem[]) => {
    for (const v of nextList) {
      if (!isSafeUrl(v.photoUrl)) {
        onFeedback('Voice portrait URL must use http(s) or a valid local path.', true);
        return;
      }
      if (v.published && v.consentApproved === false) {
        onFeedback(
          `Consent confirmation is required before publishing "${v.fullName}".`,
          true
        );
        return;
      }
    }
    setSavingKey('professorMessages');
    try {
      await saveSiteContentDoc('professorMessages', { items: nextList }, updatedByUid);
      await onRefreshSiteContent();
      onFeedback('Voices of NSS GEC Godda saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save voices.', true);
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. HERO IMAGE SLIDER MANAGER */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Homepage Hero Image Slider (Clean Photos Only)
              </h3>
              {heroLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Upload or link authentic campus buildings and NSS group photographs. Alt text is used strictly for accessibility; no text is overlaid on hero photos.
            </p>
          </div>
          <button
            type="button"
            disabled={heroLocked || savingKey === 'heroSlides'}
            onClick={() => void saveSlides(slides)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingKey === 'heroSlides' ? 'Saving...' : 'Save Hero Slides'}</span>
          </button>
        </div>

        <fieldset disabled={heroLocked} className={heroLocked ? 'opacity-60 space-y-4' : 'space-y-4'}>
        <div className="space-y-3">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-[#F3F5F7]/50"
            >
              <div className="md:col-span-2 h-16 rounded-md overflow-hidden border border-slate-200 bg-white">
                {slide.imageUrl && isSafeUrl(slide.imageUrl) ? (
                  <img
                    src={slide.imageUrl}
                    alt={slide.altText}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <AdminImageField
                  value={slide.imageUrl}
                  onChange={(url) =>
                    setSlides((prev) =>
                      prev.map((s) => (s.id === slide.id ? { ...s, imageUrl: url } : s))
                    )
                  }
                  section="branding"
                  placeholder="Image URL"
                  compact
                  onFeedback={onFeedback}
                  className="sm:col-span-2"
                />
                <input
                  type="text"
                  value={slide.altText}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((s) => (s.id === slide.id ? { ...s, altText: e.target.value } : s))
                    )
                  }
                  placeholder="Accessibility Alt Text (EN)"
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                />
                <select
                  value={slide.focalPoint || 'center'}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((s) =>
                        s.id === slide.id
                          ? { ...s, focalPoint: e.target.value as 'center' | 'top' }
                          : s
                      )
                    )
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="center">Crop: Center (Buildings)</option>
                  <option value="top">Crop: Upper Focus (People/Groups)</option>
                </select>
              </div>
              <div className="md:col-span-3 flex flex-wrap items-center justify-end gap-2">
                <label className="inline-flex items-center gap-1 text-xs font-medium text-[#14213D]">
                  <input
                    type="checkbox"
                    checked={slide.active}
                    onChange={(e) =>
                      setSlides((prev) =>
                        prev.map((s) => (s.id === slide.id ? { ...s, active: e.target.checked } : s))
                      )
                    }
                  />
                  Active
                </label>
                <button
                  type="button"
                  onClick={() => setSlides((prev) => reorderListItem(prev, idx, 'up'))}
                  disabled={idx === 0}
                  aria-label="Move slide up"
                  className="p-1.5 border border-slate-200 rounded bg-white disabled:opacity-35"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlides((prev) => reorderListItem(prev, idx, 'down'))}
                  disabled={idx === slides.length - 1}
                  aria-label="Move slide down"
                  className="p-1.5 border border-slate-200 rounded bg-white disabled:opacity-35"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlides((prev) => prev.filter((s) => s.id !== slide.id))}
                  aria-label="Delete slide"
                  className="p-1.5 text-[#D71920] hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <AdminImageField
            value={newSlide.imageUrl}
            onChange={(url) => setNewSlide({ ...newSlide, imageUrl: url })}
            section="branding"
            placeholder="New Campus Image URL or Upload"
            compact
            onFeedback={onFeedback}
            className="md:col-span-5"
          />
          <input
            type="text"
            value={newSlide.altText}
            onChange={(e) => setNewSlide({ ...newSlide, altText: e.target.value })}
            placeholder="Screen-reader alt description"
            className="md:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <select
            value={newSlide.focalPoint}
            onChange={(e) =>
              setNewSlide({ ...newSlide, focalPoint: e.target.value as 'center' | 'top' })
            }
            className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="center">Crop: Center</option>
            <option value="top">Crop: Upper Focus</option>
          </select>
          <button
            type="button"
            onClick={() => {
              if (!newSlide.imageUrl.trim() || !isSafeUrl(newSlide.imageUrl)) {
                onFeedback('Enter or upload a valid image URL before adding a slide.', true);
                return;
              }
              setSlides((prev) => [
                ...prev,
                {
                  id: `slide_${Date.now()}`,
                  imageUrl: newSlide.imageUrl.trim(),
                  altText: newSlide.altText.trim() || 'GEC Godda Campus Photograph',
                  altTextHi: newSlide.altTextHi.trim(),
                  focalPoint: newSlide.focalPoint,
                  displayOrder: prev.length + 1,
                  active: true,
                },
              ]);
              setNewSlide({ imageUrl: '', altText: '', altTextHi: '', focalPoint: 'center' });
            }}
            className="md:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
          >
            <Plus className="w-3.5 h-3.5" /> Add Slide
          </button>
        </div>
        </fieldset>
      </div>

      {/* 2. OUR OBJECTIVES MANAGER */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Our Objectives Section (Bilingual & Illustrations)
              </h3>
              {objectivesLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">
              Leave Illustration URL blank to use the built-in editorial vector illustration for each NSS objective.
            </p>
          </div>
          <button
            type="button"
            disabled={objectivesLocked || savingKey === 'objectives'}
            onClick={() => void saveObjectives(objList)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingKey === 'objectives' ? 'Saving...' : 'Save Objectives'}</span>
          </button>
        </div>

        <fieldset disabled={objectivesLocked} className={objectivesLocked ? 'opacity-60 space-y-4' : 'space-y-4'}>
        <div className="space-y-3">
          {objList.map((obj, idx) => (
            <div key={obj.id} className="border border-slate-200 rounded-lg p-3.5 space-y-2 bg-[#F3F5F7]/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#14213D]">Objective #{idx + 1}</span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={obj.icon}
                    onChange={(e) =>
                      setObjList((prev) =>
                        prev.map((o) =>
                          o.id === obj.id ? { ...o, icon: e.target.value as ObjectiveIconKey } : o
                        )
                      )
                    }
                    className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                  >
                    {OBJECTIVE_ICONS.map((ic) => (
                      <option key={ic} value={ic}>{ic}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setObjList((prev) => reorderListItem(prev, idx, 'up'))}
                    disabled={idx === 0}
                    className="p-1 border border-slate-200 rounded bg-white disabled:opacity-35"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setObjList((prev) => reorderListItem(prev, idx, 'down'))}
                    disabled={idx === objList.length - 1}
                    className="p-1 border border-slate-200 rounded bg-white disabled:opacity-35"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setObjList((prev) => prev.filter((o) => o.id !== obj.id))}
                    className="p-1 text-[#D71920]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={obj.title}
                  onChange={(e) =>
                    setObjList((prev) =>
                      prev.map((o) => (o.id === obj.id ? { ...o, title: e.target.value } : o))
                    )
                  }
                  placeholder="Title (English)"
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
                <input
                  type="text"
                  value={obj.titleHi}
                  onChange={(e) =>
                    setObjList((prev) =>
                      prev.map((o) => (o.id === obj.id ? { ...o, titleHi: e.target.value } : o))
                    )
                  }
                  placeholder="Title (Hindi)"
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
                <textarea
                  rows={2}
                  value={obj.description}
                  onChange={(e) =>
                    setObjList((prev) =>
                      prev.map((o) => (o.id === obj.id ? { ...o, description: e.target.value } : o))
                    )
                  }
                  placeholder="Description (English)"
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
                <textarea
                  rows={2}
                  value={obj.descriptionHi}
                  onChange={(e) =>
                    setObjList((prev) =>
                      prev.map((o) => (o.id === obj.id ? { ...o, descriptionHi: e.target.value } : o))
                    )
                  }
                  placeholder="Description (Hindi)"
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
                <AdminImageField
                  value={obj.imageUrl || ''}
                  onChange={(url) =>
                    setObjList((prev) =>
                      prev.map((o) => (o.id === obj.id ? { ...o, imageUrl: url } : o))
                    )
                  }
                  section="objectives"
                  placeholder="Optional Custom Illustration URL"
                  compact
                  onFeedback={onFeedback}
                  className="md:col-span-2"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={newObjective.title}
            onChange={(e) => setNewObjective({ ...newObjective, title: e.target.value })}
            placeholder="New Objective Title (EN)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={newObjective.titleHi}
            onChange={(e) => setNewObjective({ ...newObjective, titleHi: e.target.value })}
            placeholder="New Objective Title (HI)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={newObjective.description}
            onChange={(e) => setNewObjective({ ...newObjective, description: e.target.value })}
            placeholder="Description (EN)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={newObjective.descriptionHi}
              onChange={(e) => setNewObjective({ ...newObjective, descriptionHi: e.target.value })}
              placeholder="Description (HI)"
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
            <button
              type="button"
              onClick={() => {
                if (!newObjective.title.trim() || !newObjective.description.trim()) {
                  onFeedback('Objective title and description are required.', true);
                  return;
                }
                setObjList((prev) => [
                  ...prev,
                  {
                    id: `obj_${Date.now()}`,
                    icon: newObjective.icon,
                    title: newObjective.title.trim(),
                    titleHi: newObjective.titleHi.trim() || newObjective.title.trim(),
                    description: newObjective.description.trim(),
                    descriptionHi: newObjective.descriptionHi.trim() || newObjective.description.trim(),
                    imageUrl: newObjective.imageUrl.trim(),
                    displayOrder: prev.length + 1,
                  },
                ]);
                setNewObjective({
                  icon: 'community',
                  title: '',
                  titleHi: '',
                  description: '',
                  descriptionHi: '',
                  imageUrl: '',
                });
              }}
              className="inline-flex items-center gap-1 px-3 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
        </fieldset>
      </div>

      {/* 3. COLLABORATORS MANAGER */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Our Collaborators (Verified Partners Only)
              </h3>
              {objectivesLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">
              Add verified collaborating institutions, blood banks, or civic partners. Rendered on a clean white homepage band preserving logo aspect ratio.
            </p>
          </div>
          <button
            type="button"
            disabled={objectivesLocked || savingKey === 'collaborators'}
            onClick={() => void saveCollaborators(collabList)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingKey === 'collaborators' ? 'Saving...' : 'Save Collaborators'}</span>
          </button>
        </div>

        <fieldset disabled={objectivesLocked} className={objectivesLocked ? 'opacity-60 space-y-4' : 'space-y-4'}>

        {collabList.length > 0 && (
          <div className="space-y-2">
            {collabList.map((c, idx) => (
              <div
                key={c.id}
                className="border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 bg-[#F3F5F7]/40"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#14213D]">{c.name}</p>
                  {c.description && <p className="text-xs text-[#4B5563] mt-0.5">{c.description}</p>}
                  <p className="text-xs text-[#6B7280] truncate">{c.logoUrl}</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={c.active}
                      onChange={(e) =>
                        setCollabList((prev) =>
                          prev.map((item) => (item.id === c.id ? { ...item, active: e.target.checked } : item))
                        )
                      }
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    onClick={() => setCollabList((prev) => reorderListItem(prev, idx, 'up'))}
                    disabled={idx === 0}
                    className="p-1 border border-slate-200 rounded bg-white disabled:opacity-35"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollabList((prev) => reorderListItem(prev, idx, 'down'))}
                    disabled={idx === collabList.length - 1}
                    className="p-1 border border-slate-200 rounded bg-white disabled:opacity-35"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollabList((prev) => prev.filter((item) => item.id !== c.id))}
                    className="p-1 text-[#D71920]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
          <input
            type="text"
            value={newCollab.name}
            onChange={(e) => setNewCollab({ ...newCollab, name: e.target.value })}
            placeholder="Partner Name *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <AdminImageField
            value={newCollab.logoUrl}
            onChange={(url) => setNewCollab({ ...newCollab, logoUrl: url })}
            section="objectives"
            placeholder="Logo Image URL or Upload *"
            compact
            onFeedback={onFeedback}
          />
          <input
            type="text"
            value={newCollab.websiteUrl}
            onChange={(e) => setNewCollab({ ...newCollab, websiteUrl: e.target.value })}
            placeholder="Website URL (Optional)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={newCollab.description}
              onChange={(e) => setNewCollab({ ...newCollab, description: e.target.value })}
              placeholder="Short Collaboration Note (Optional)"
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
            <button
              type="button"
              onClick={() => {
                if (!newCollab.name.trim() || !newCollab.logoUrl.trim() || !isSafeUrl(newCollab.logoUrl)) {
                  onFeedback('Partner name and valid logo URL are required.', true);
                  return;
                }
                setCollabList((prev) => [
                  ...prev,
                  {
                    id: `collab_${Date.now()}`,
                    name: newCollab.name.trim(),
                    nameHi: newCollab.nameHi.trim(),
                    logoUrl: newCollab.logoUrl.trim(),
                    websiteUrl: newCollab.websiteUrl.trim(),
                    description: newCollab.description.trim(),
                    descriptionHi: newCollab.descriptionHi.trim(),
                    displayOrder: prev.length + 1,
                    active: true,
                  },
                ]);
                setNewCollab({
                  name: '',
                  nameHi: '',
                  logoUrl: '',
                  websiteUrl: '',
                  description: '',
                  descriptionHi: '',
                });
              }}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
        </fieldset>
      </div>

      {/* 4. VOICES OF NSS GEC GODDA CAROUSEL MANAGER (CONSENT REQUIRED) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Voices of NSS GEC Godda Carousel (Consent Required)
              </h3>
              {objectivesLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">
              Displayed immediately after Our Collaborators. Only entries with both Published and Consent Confirmed enabled are shown publicly.
            </p>
          </div>
          <button
            type="button"
            disabled={objectivesLocked || savingKey === 'professorMessages'}
            onClick={() => void saveVoices(voiceList)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingKey === 'professorMessages' ? 'Saving...' : 'Save Voices'}</span>
          </button>
        </div>

        <fieldset disabled={objectivesLocked} className={objectivesLocked ? 'opacity-60 space-y-4' : 'space-y-4'}>

        {voiceList.length > 0 && (
          <div className="space-y-3">
            {voiceList.map((p, idx) => (
              <div
                key={p.id}
                className="border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F3F5F7]/40"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#14213D]">
                    {p.fullName} —{' '}
                    <span className="text-xs text-[#D71920]">
                      {p.designation}
                      {p.contributorType ? ` (${p.contributorType})` : ''}
                    </span>
                  </p>
                  {p.department && <p className="text-xs text-[#6B7280]">{p.department}</p>}
                  <p className="text-xs text-[#252525] italic mt-1 line-clamp-2">“{p.quote}”</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <label className="text-xs inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={p.consentApproved === true}
                      onChange={(e) =>
                        setVoiceList((prev) =>
                          prev.map((item) =>
                            item.id === p.id
                              ? { ...item, consentApproved: e.target.checked }
                              : item
                          )
                        )
                      }
                    />
                    Consent Confirmed
                  </label>
                  <label className="text-xs inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={p.published}
                      onChange={(e) =>
                        setVoiceList((prev) =>
                          prev.map((item) => (item.id === p.id ? { ...item, published: e.target.checked } : item))
                        )
                      }
                    />
                    Published
                  </label>
                  <button
                    type="button"
                    onClick={() => setVoiceList((prev) => reorderListItem(prev, idx, 'up'))}
                    disabled={idx === 0}
                    className="p-1 border border-slate-200 rounded bg-white disabled:opacity-35"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceList((prev) => reorderListItem(prev, idx, 'down'))}
                    disabled={idx === voiceList.length - 1}
                    className="p-1 border border-slate-200 rounded bg-white disabled:opacity-35"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceList((prev) => prev.filter((item) => item.id !== p.id))}
                    className="p-1 text-[#D71920]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
          <input
            type="text"
            value={newVoice.fullName}
            onChange={(e) => setNewVoice({ ...newVoice, fullName: e.target.value })}
            placeholder="Full Name *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <select
            value={newVoice.contributorType}
            onChange={(e) =>
              setNewVoice({ ...newVoice, contributorType: e.target.value as VoiceContributorType })
            }
            className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            {CONTRIBUTOR_TYPES.map((ct) => (
              <option key={ct.value} value={ct.value}>{ct.label}</option>
            ))}
          </select>
          <input
            type="text"
            value={newVoice.designation}
            onChange={(e) => setNewVoice({ ...newVoice, designation: e.target.value })}
            placeholder="Verified Designation (EN) *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={newVoice.department}
            onChange={(e) => setNewVoice({ ...newVoice, department: e.target.value })}
            placeholder="Department / Batch (Optional)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <AdminImageField
            value={newVoice.photoUrl}
            onChange={(url) => setNewVoice({ ...newVoice, photoUrl: url })}
            section="objectives"
            placeholder="Portrait Photo URL or Upload (Optional)"
            compact
            onFeedback={onFeedback}
            className="md:col-span-2"
          />
          <textarea
            rows={2}
            value={newVoice.quote}
            onChange={(e) => setNewVoice({ ...newVoice, quote: e.target.value })}
            placeholder="Reflection / Quote (English) *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <textarea
            rows={2}
            value={newVoice.quoteHi}
            onChange={(e) => setNewVoice({ ...newVoice, quoteHi: e.target.value })}
            placeholder="Reflection / Quote (Hindi - Optional)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D] cursor-pointer">
              <input
                type="checkbox"
                checked={newVoice.consentApproved}
                onChange={(e) => setNewVoice({ ...newVoice, consentApproved: e.target.checked })}
              />
              <span>I confirm explicit contributor consent for public display *</span>
            </label>
            <button
              type="button"
              onClick={() => {
                if (!newVoice.fullName.trim() || !newVoice.designation.trim() || !newVoice.quote.trim()) {
                  onFeedback('Full name, designation, and message quote are required.', true);
                  return;
                }
                if (!newVoice.consentApproved) {
                  onFeedback('Please confirm contributor consent before adding a voice.', true);
                  return;
                }
                if (!isSafeUrl(newVoice.photoUrl)) {
                  onFeedback('Invalid portrait URL.', true);
                  return;
                }
                setVoiceList((prev) => [
                  ...prev,
                  {
                    id: `voice_${Date.now()}`,
                    fullName: newVoice.fullName.trim(),
                    designation: newVoice.designation.trim(),
                    designationHi: newVoice.designationHi.trim(),
                    contributorType: newVoice.contributorType,
                    department: newVoice.department.trim(),
                    departmentHi: newVoice.departmentHi.trim(),
                    photoUrl: newVoice.photoUrl.trim(),
                    quote: newVoice.quote.trim(),
                    quoteHi: newVoice.quoteHi.trim(),
                    consentApproved: true,
                    displayOrder: prev.length + 1,
                    published: true,
                  },
                ]);
                setNewVoice({
                  fullName: '',
                  designation: '',
                  designationHi: '',
                  contributorType: 'Faculty',
                  department: '',
                  departmentHi: '',
                  photoUrl: '',
                  quote: '',
                  quoteHi: '',
                  consentApproved: false,
                });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> Add Voice
            </button>
          </div>
        </div>
        </fieldset>
      </div>
    </div>
  );
};
