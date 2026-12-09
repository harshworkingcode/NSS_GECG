// Pure isomorphic Admin permission definitions, resolution, and section mapping helpers.
// Safe for both browser bundles and Node server routes (no Node-only imports).

export type AdminPermissionKey =
  | 'hero_banner'
  | 'objectives'
  | 'notices'
  | 'activities_events'
  | 'gallery'
  | 'merchandise'
  | 'volunteers_hours'
  | 'certificates'
  | 'support_contact'
  | 'footer_navigation';

export type AdminPermissionMap = Record<AdminPermissionKey, boolean>;
export type AdminPermissionOverrides = Partial<Record<AdminPermissionKey, boolean>>;

export interface AdminPermissionDefinition {
  key: AdminPermissionKey;
  label: string;
  description: string;
}

export const ADMIN_PERMISSION_DEFINITIONS: readonly AdminPermissionDefinition[] = [
  {
    key: 'hero_banner',
    label: 'Homepage Hero & Banner',
    description: 'Main hero title, subtitle, tagline, institutional logos, and homepage hero slider images.',
  },
  {
    key: 'objectives',
    label: 'Institutional Mandate & Objectives',
    description: 'Our Objectives cards, About Unit copy, Unit Statistics, Achievements, Collaborators, and Voices.',
  },
  {
    key: 'notices',
    label: 'Notices & Announcements',
    description: 'Top announcement bar, Latest Updates marquee/cards, and Official Notices & Circulars.',
  },
  {
    key: 'activities_events',
    label: 'Activities, Events & Attendance',
    description: 'Routine activities, event schedules, event registrations, and event attendance tracking.',
  },
  {
    key: 'gallery',
    label: 'Gallery Photos & Albums',
    description: 'Photo albums, campus event gallery photographs, and documentary media items.',
  },
  {
    key: 'merchandise',
    label: 'Merchandise Store & Pricing',
    description: 'Merchandise catalog, pricing, inventory, order updates, and store settings (Razorpay stays Superadmin-only).',
  },
  {
    key: 'volunteers_hours',
    label: 'Volunteers & Service Hours Ledger',
    description: 'My Hours & CSV Ledger, Volunteer Registry, service hours approvals, rules, and audit logs.',
  },
  {
    key: 'certificates',
    label: 'Certificates',
    description: 'Issue, revoke, and manage verified volunteer and event certificates.',
  },
  {
    key: 'support_contact',
    label: 'Support & Contact Details',
    description: 'Campus contact details, map coordinates, Blood Donors, Contact Inquiries, Team Directory, Blog, and FAQs.',
  },
  {
    key: 'footer_navigation',
    label: 'Footer & Navigation Links',
    description: 'Footer social links and legal policy documents (Privacy Policy & Terms & Conditions).',
  },
] as const;

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermissionMap = {
  hero_banner: true,
  objectives: true,
  notices: true,
  activities_events: true,
  gallery: true,
  merchandise: true,
  volunteers_hours: true,
  certificates: true,
  support_contact: true,
  footer_navigation: true,
};

export const ADMIN_PERMISSION_KEYS: readonly AdminPermissionKey[] = ADMIN_PERMISSION_DEFINITIONS.map(
  (def) => def.key
);

export function getPermissionLabel(key: AdminPermissionKey): string {
  return ADMIN_PERMISSION_DEFINITIONS.find((d) => d.key === key)?.label || key;
}

export function normalizeAdminPermissionMap(
  raw: unknown,
  fallback: AdminPermissionMap = DEFAULT_ADMIN_PERMISSIONS
): AdminPermissionMap {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const result = { ...fallback };
  for (const key of ADMIN_PERMISSION_KEYS) {
    if (typeof input[key] === 'boolean') {
      result[key] = input[key] as boolean;
    }
  }
  return result;
}

export function normalizeAdminPermissionOverrides(raw: unknown): AdminPermissionOverrides {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const input = raw as Record<string, unknown>;
  const cleaned: AdminPermissionOverrides = {};
  for (const key of ADMIN_PERMISSION_KEYS) {
    if (typeof input[key] === 'boolean') {
      cleaned[key] = input[key] as boolean;
    }
  }
  return cleaned;
}

export function resolveEffectiveAdminPermissions(
  globalPermissions: Partial<AdminPermissionMap> | null | undefined,
  accountOverrides?: AdminPermissionOverrides | null
): AdminPermissionMap {
  const base = normalizeAdminPermissionMap(globalPermissions, DEFAULT_ADMIN_PERMISSIONS);
  if (!accountOverrides || typeof accountOverrides !== 'object') {
    return base;
  }
  const overrides = normalizeAdminPermissionOverrides(accountOverrides);
  return {
    ...base,
    ...overrides,
  };
}

export function resolvePermissionKeyForCollection(collectionName: string): AdminPermissionKey | null {
  switch (collectionName) {
    case 'activities':
    case 'events':
    case 'attendance':
    case 'eventRegistrations':
      return 'activities_events';
    case 'notices':
    case 'latestUpdates':
      return 'notices';
    case 'galleryAlbums':
    case 'galleryItems':
      return 'gallery';
    case 'merchandiseProducts':
    case 'merchandiseOrders':
    case 'merchandiseOrderTrackers':
      return 'merchandise';
    case 'volunteers':
    case 'hourAuditLogs':
    case 'publicVolunteerHours':
      return 'volunteers_hours';
    case 'certificates':
    case 'certificateVerifications':
    case 'certificateTemplates':
      return 'certificates';
    case 'bloodDonors':
    case 'contactMessages':
    case 'teamMembers':
    case 'blogPosts':
    case 'faqs':
      return 'support_contact';
    case 'achievements':
      return 'objectives';
    default:
      return null;
  }
}

export function resolvePermissionKeyForSiteContentDoc(
  docKey: string
): AdminPermissionKey | 'composite_settings' | 'composite_contactInfo' | null {
  switch (docKey) {
    case 'heroSlides':
      return 'hero_banner';
    case 'objectives':
    case 'collaborators':
    case 'professorMessages':
    case 'statistics':
      return 'objectives';
    case 'storeSettings':
      return 'merchandise';
    case 'serviceHoursRules':
      return 'volunteers_hours';
    case 'legal':
      return 'footer_navigation';
    case 'settings':
      return 'composite_settings';
    case 'contactInfo':
      return 'composite_contactInfo';
    default:
      return null;
  }
}

export const SETTINGS_FIELD_GROUPS: Record<
  'hero_banner' | 'notices' | 'objectives',
  readonly string[]
> = {
  hero_banner: [
    'heroTitle',
    'heroTitleHi',
    'heroSubtitle',
    'heroSubtitleHi',
    'officialLogoUrl',
    'collegeSealUrl',
  ],
  notices: [
    'announcementText',
    'announcementTextHi',
    'announcementLink',
    'announcementActive',
  ],
  objectives: [
    'aboutUnitIntro',
    'aboutUnitIntroHi',
    'aboutUnitVision',
    'aboutUnitVisionHi',
    'aboutUnitMission',
    'aboutUnitMissionHi',
  ],
};

function normalizeFieldVal(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function stableSocialSignature(raw: unknown): string {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const keys = ['facebook', 'instagram', 'x', 'youtube', 'linkedin'] as const;
  return JSON.stringify(
    keys.map((k) => [k, typeof obj[k] === 'string' ? obj[k].trim() : ''])
  );
}

export function findBlockedPermissionForSettingsUpdate(
  existingData: Record<string, unknown> | undefined | null,
  incomingData: Record<string, unknown>,
  permissions: AdminPermissionMap
): AdminPermissionKey | null {
  const existing = existingData || {};
  const groups: Array<'hero_banner' | 'notices' | 'objectives'> = [
    'hero_banner',
    'notices',
    'objectives',
  ];

  // If none of the settings-controlled permissions are enabled, always block writes.
  if (!permissions.hero_banner && !permissions.notices && !permissions.objectives) {
    return 'hero_banner';
  }

  for (const group of groups) {
    if (permissions[group]) continue;
    for (const field of SETTINGS_FIELD_GROUPS[group]) {
      if (!(field in incomingData)) continue;
      const nextVal = incomingData[field];
      const prevVal = existing[field];
      if (field === 'announcementActive') {
        const prevBool = typeof prevVal === 'boolean' ? prevVal : true;
        const nextBool = Boolean(nextVal);
        if (nextBool !== prevBool) return group;
        continue;
      }
      if (normalizeFieldVal(nextVal) !== normalizeFieldVal(prevVal)) {
        return group;
      }
    }
  }
  return null;
}

export function findBlockedPermissionForContactInfoUpdate(
  existingData: Record<string, unknown> | undefined | null,
  incomingData: Record<string, unknown>,
  permissions: AdminPermissionMap
): AdminPermissionKey | null {
  const existing = existingData || {};
  if (!permissions.support_contact && !permissions.footer_navigation) {
    return 'support_contact';
  }

  if (!permissions.footer_navigation && 'socialLinks' in incomingData) {
    if (stableSocialSignature(incomingData.socialLinks) !== stableSocialSignature(existing.socialLinks)) {
      return 'footer_navigation';
    }
  }

  if (!permissions.support_contact) {
    const supportFields = [
      'institutionName',
      'institutionNameHi',
      'address',
      'addressHi',
      'officialEmail',
      'contactPhone',
      'officeHours',
      'officeHoursHi',
      'latitude',
      'longitude',
    ];
    for (const field of supportFields) {
      if (!(field in incomingData)) continue;
      if (normalizeFieldVal(incomingData[field]) !== normalizeFieldVal(existing[field])) {
        return 'support_contact';
      }
    }
  }

  return null;
}

export function resolvePermissionKeyForUploadSection(section: string): AdminPermissionKey | null {
  switch (String(section || '').trim().toLowerCase()) {
    case 'branding':
    case 'hero':
      return 'hero_banner';
    case 'objectives':
    case 'achievements':
      return 'objectives';
    case 'notices':
      return 'notices';
    case 'activities':
    case 'events':
      return 'activities_events';
    case 'gallery':
      return 'gallery';
    case 'merchandise':
      return 'merchandise';
    case 'certificates':
      return 'certificates';
    case 'team':
    case 'blog':
      return 'support_contact';
    default:
      return null;
  }
}
