import type {
  CollaboratorItem,
  HeroSlideItem,
  LatestUpdateItem,
  NssActivity,
  NssEvent,
  NssObjectiveItem,
  ProfessorMessageItem,
  SiteStatistics,
} from '../types/nss';
import { isSafeUrl } from './validation';

export type MerchandiseTab = 'shop' | 'cart' | 'checkout' | 'orders';

export function getActiveOrderedHeroSlides(slides: HeroSlideItem[]): HeroSlideItem[] {
  return [...slides]
    .filter((s) => s.active && Boolean(s.imageUrl?.trim()) && isSafeUrl(s.imageUrl))
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export function getOrderedObjectives(items: NssObjectiveItem[]): NssObjectiveItem[] {
  return [...items]
    .filter((item) => !item.imageUrl || isSafeUrl(item.imageUrl))
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export function getVisibleCollaborators(items: CollaboratorItem[]): CollaboratorItem[] {
  return [...items]
    .filter(
      (c) =>
        c.active &&
        Boolean(c.name?.trim()) &&
        Boolean(c.logoUrl?.trim()) &&
        isSafeUrl(c.logoUrl) &&
        isSafeUrl(c.websiteUrl)
    )
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export function getVisibleProfessorMessages(items: ProfessorMessageItem[]): ProfessorMessageItem[] {
  return [...items]
    .filter(
      (p) =>
        p.published &&
        p.consentApproved !== false &&
        Boolean(p.fullName?.trim()) &&
        Boolean(p.designation?.trim()) &&
        Boolean(p.quote?.trim()) &&
        isSafeUrl(p.photoUrl)
    )
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

/** Strict consent-gated filter for Voices of NSS GEC Godda section */
export function getVisibleVoices(items: ProfessorMessageItem[]): ProfessorMessageItem[] {
  return [...items]
    .filter(
      (v) =>
        v.published === true &&
        v.consentApproved === true &&
        Boolean(v.fullName?.trim()) &&
        Boolean(v.designation?.trim()) &&
        Boolean(v.quote?.trim()) &&
        isSafeUrl(v.photoUrl)
    )
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export function isLatestUpdateActive(item: LatestUpdateItem, todayIso?: string): boolean {
  if (item.publishStatus !== 'Published') return false;
  if (item.category !== 'Announcement' && item.category !== 'UpcomingEvent') return false;
  if (!item.title?.trim()) return false;
  if (item.actionUrl && !isSafeUrl(item.actionUrl)) return false;
  if (item.attachmentUrl && !isSafeUrl(item.attachmentUrl)) return false;

  const referenceDate = (todayIso || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const exp = (item.expiryDate || '').trim().slice(0, 10);
  if (exp && /^\d{4}-\d{2}-\d{2}$/.test(exp) && exp < referenceDate) {
    return false;
  }
  return true;
}

export function sortLatestUpdates(items: LatestUpdateItem[]): LatestUpdateItem[] {
  return [...items].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return a.pinned ? -1 : 1;
    }
    const prioDiff = Number(b.priority || 0) - Number(a.priority || 0);
    if (prioDiff !== 0) return prioDiff;
    return (b.publishedDate || '').localeCompare(a.publishedDate || '');
  });
}

export function partitionLatestUpdates(items: LatestUpdateItem[], todayIso?: string) {
  const active = sortLatestUpdates(items.filter((item) => isLatestUpdateActive(item, todayIso)));
  return {
    allActive: active,
    announcements: active.filter((item) => item.category === 'Announcement'),
    upcomingEvents: active.filter((item) => item.category === 'UpcomingEvent'),
  };
}

export function formatReadableDate(dateStr: string | undefined, lang: 'en' | 'hi' = 'en'): string {
  const cleaned = (dateStr || '').trim();
  if (!cleaned) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(cleaned);
  if (!match) return cleaned;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dt.getTime())) return cleaned;
  return dt.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getHomeEventsList(events: NssEvent[], maxCount = 4): NssEvent[] {
  const upcoming = [...events]
    .filter((e) => e.category === 'Upcoming' || e.category === 'Ongoing')
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const completed = [...events]
    .filter((e) => e.category === 'Completed')
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return [...upcoming, ...completed].slice(0, maxCount);
}

export function getHomeActivitiesList(activities: NssActivity[], maxCount = 6): NssActivity[] {
  return [...activities]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, maxCount);
}

export function extractDistinctCategories(activities: { category?: string }[]): string[] {
  const seen = new Set<string>();
  for (const item of activities) {
    const cat = (item.category || '').trim();
    if (cat) seen.add(cat);
  }
  return Array.from(seen);
}

export function computeHomeImpactSummary(params: {
  statistics: SiteStatistics;
  liveActivitiesCount?: number;
  visitorCount?: number;
}) {
  const volunteers = Math.max(0, Number(params.statistics.totalVolunteers || 0));
  const statsActivities = Math.max(0, Number(params.statistics.totalActivities || 0));
  const liveActs = Math.max(0, Number(params.liveActivitiesCount ?? 0));
  const activitiesCompleted = liveActs > 0 ? liveActs : statsActivities;
  const verifiedHours = Math.max(0, Number(params.statistics.totalVerifiedHours || 0));
  const websiteVisitors = Math.max(0, Number(params.visitorCount || 0));

  return {
    volunteers,
    activitiesCompleted,
    verifiedHours,
    websiteVisitors,
  };
}

export function getNextSlideIndex(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 1) return 0;
  const normalized = ((currentIndex % totalSlides) + totalSlides) % totalSlides;
  return (normalized + 1) % totalSlides;
}

export function getPrevSlideIndex(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 1) return 0;
  const normalized = ((currentIndex % totalSlides) + totalSlides) % totalSlides;
  return (normalized - 1 + totalSlides) % totalSlides;
}

export function reorderListItem<T extends { displayOrder: number }>(
  list: T[],
  index: number,
  direction: 'up' | 'down'
): T[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= list.length || targetIndex < 0 || targetIndex >= list.length) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(index, 1);
  copy.splice(targetIndex, 0, moved);
  return copy.map((item, idx) => ({ ...item, displayOrder: idx + 1 }));
}

export function resolveMerchandiseTab(rawTab: string | null | undefined): MerchandiseTab {
  const normalized = (rawTab || '').trim().toLowerCase();
  if (normalized === 'cart') return 'cart';
  if (normalized === 'checkout') return 'checkout';
  if (normalized === 'orders' || normalized === 'track') return 'orders';
  return 'shop';
}

export const OFFICIAL_GEC_GODDA_ADDRESS =
  'Vill.: Chatra, P.S.: Poreyahat, Dist.: Godda, Jharkhand – 814153';
export const OFFICIAL_GEC_GODDA_ADDRESS_HI =
  'ग्राम: चतरा, थाना: पोड़ैयाहाट, जिला: गोड्डा, झारखंड – 814153';
export const OFFICIAL_GEC_GODDA_COORDS = {
  lat: 24.6518,
  lng: 87.2378,
} as const;

export function resolveOfficialCampusAddress(address?: string): string {
  const trimmed = address?.trim() || '';
  if (!trimmed || trimmed === 'Godda, Jharkhand, India') {
    return OFFICIAL_GEC_GODDA_ADDRESS;
  }
  return trimmed;
}

export function resolveOfficialCampusCoords(lat?: number, lng?: number): { lat: number; lng: number } {
  const validLat = Number(lat);
  const validLng = Number(lng);
  if (
    !Number.isFinite(validLat) ||
    !Number.isFinite(validLng) ||
    (Math.abs(validLat - 24.8286) < 0.0005 && Math.abs(validLng - 87.2135) < 0.0005)
  ) {
    return { ...OFFICIAL_GEC_GODDA_COORDS };
  }
  return { lat: validLat, lng: validLng };
}
