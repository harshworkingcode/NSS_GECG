import type {
  CollaboratorItem,
  HeroSlideItem,
  NssObjectiveItem,
  ProfessorMessageItem,
} from '../types/nss';
import { isSafeUrl } from './validation';

export type MerchandiseTab = 'shop' | 'cart' | 'checkout' | 'orders';

export function getActiveOrderedHeroSlides(slides: HeroSlideItem[]): HeroSlideItem[] {
  return [...slides]
    .filter((s) => s.active && Boolean(s.imageUrl?.trim()) && isSafeUrl(s.imageUrl))
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export function getOrderedObjectives(items: NssObjectiveItem[]): NssObjectiveItem[] {
  return [...items].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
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
        Boolean(p.fullName?.trim()) &&
        Boolean(p.designation?.trim()) &&
        Boolean(p.quote?.trim()) &&
        isSafeUrl(p.photoUrl)
    )
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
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
