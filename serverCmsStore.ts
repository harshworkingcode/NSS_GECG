import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  normalizeAdminPermissionMap,
  type AdminPermissionMap,
} from './src/utils/adminPermissions.js';
import {
  resolveStatelessSigningSecret,
  type AdminAccountRecord,
  type SuperadminSetupRecord,
} from './src/utils/rbacAuth.js';
import {
  validateCoordinatorRowInput,
  type CoordinatorHourEntry,
} from './src/utils/coordinatorHours.js';
import {
  createEmptyVisitorAnalytics,
  type PersistedVisitorAnalytics,
} from './src/utils/visitorAnalytics.js';

export const ALLOWED_SITE_CONTENT_KEYS = new Set([
  'settings',
  'statistics',
  'contactInfo',
  'legal',
  'heroSlides',
  'objectives',
  'collaborators',
  'professorMessages',
  'storeSettings',
  'serviceHoursRules',
]);

export const PUBLIC_CMS_COLLECTIONS = new Set([
  'activities',
  'events',
  'notices',
  'latestUpdates',
  'galleryAlbums',
  'galleryItems',
  'achievements',
  'teamMembers',
  'blogPosts',
  'faqs',
  'merchandiseProducts',
]);

export const ALL_CMS_COLLECTIONS = new Set([
  ...PUBLIC_CMS_COLLECTIONS,
  'merchandiseOrders',
  'merchandiseOrderTrackers',
  'certificates',
  'certificateVerifications',
  'bloodDonors',
  'contactMessages',
  'volunteers',
  'publicVolunteerHours',
  'attendance',
  'hourAuditLogs',
  'certificateTemplates',
  'eventRegistrations',
]);

export interface PersistedRbacConfig {
  tokenSigningSecret: string;
  superadminSetup: SuperadminSetupRecord | null;
  adminAccounts: AdminAccountRecord[];
  adminPermissions: AdminPermissionMap;
  updatedAt: string;
}

export interface PersistedRazorpayOverride {
  keyId: string;
  keySecret: string;
  updatedAt: string;
}

export interface PersistedCmsStore {
  siteContent: Record<string, Record<string, unknown>>;
  collections: Record<string, Array<Record<string, unknown> & { id: string }>>;
  deletedIds: Record<string, string[]>;
  razorpayOverride: PersistedRazorpayOverride | null;
  updatedAt: string;
}

export interface PersistedCoordinatorHoursStore {
  entries: CoordinatorHourEntry[];
  updatedAt: string;
}

export interface PersistedUnifiedData {
  rbacConfig: PersistedRbacConfig;
  cmsStore: PersistedCmsStore;
  coordinatorHours: PersistedCoordinatorHoursStore;
  visitorAnalytics: PersistedVisitorAnalytics;
  updatedAt: string;
}

export interface StoreManagerOptions {
  fallbackSigningSecret?: string;
  seedDataDir?: string;
  projectId?: string;
  unifiedJsonPath?: string;
  isVercel?: boolean;
}

function resolveEnvSigningSecret(projectId?: string): string | null {
  return resolveStatelessSigningSecret({
    sessionSecret: process.env.SESSION_SECRET,
    portalTokenSecret: process.env.PORTAL_TOKEN_SECRET,
    tokenSigningSecret: process.env.TOKEN_SIGNING_SECRET,
    superadminPassword: process.env.SUPERADMIN_PASSWORD,
    superadminEmail: process.env.SUPERADMIN_EMAIL,
    projectId,
  });
}

function createEmptyCollections(): Record<string, Array<Record<string, unknown> & { id: string }>> {
  const emptyCollections: Record<string, Array<Record<string, unknown> & { id: string }>> = {};
  for (const col of ALL_CMS_COLLECTIONS) {
    emptyCollections[col] = [];
  }
  return emptyCollections;
}

function normalizeLoadedRbacConfig(
  raw: Partial<PersistedRbacConfig> | null | undefined,
  envSigningSecret: string | null,
  fallbackSigningSecret?: string
): { config: PersistedRbacConfig; hasPersistedSecret: boolean } {
  const persistedSecret =
    raw && typeof raw.tokenSigningSecret === 'string' && raw.tokenSigningSecret.length >= 64
      ? raw.tokenSigningSecret
      : null;
  const secret =
    envSigningSecret ||
    persistedSecret ||
    (fallbackSigningSecret && fallbackSigningSecret.length >= 64
      ? fallbackSigningSecret
      : crypto.randomBytes(32).toString('hex'));

  return {
    hasPersistedSecret: Boolean(persistedSecret),
    config: {
      tokenSigningSecret: secret,
      superadminSetup: raw?.superadminSetup || null,
      adminAccounts: Array.isArray(raw?.adminAccounts) ? raw.adminAccounts : [],
      adminPermissions: normalizeAdminPermissionMap(
        raw?.adminPermissions,
        DEFAULT_ADMIN_PERMISSIONS
      ),
      updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    },
  };
}

function normalizeLoadedCmsStore(raw: Partial<PersistedCmsStore> | null | undefined): PersistedCmsStore {
  const mergedCols = createEmptyCollections();
  if (raw?.collections && typeof raw.collections === 'object') {
    for (const col of ALL_CMS_COLLECTIONS) {
      if (Array.isArray(raw.collections[col])) {
        mergedCols[col] = raw.collections[col] as Array<Record<string, unknown> & { id: string }>;
      }
    }
  }
  return {
    siteContent: raw?.siteContent && typeof raw.siteContent === 'object' ? raw.siteContent : {},
    collections: mergedCols,
    deletedIds: raw?.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {},
    razorpayOverride:
      raw?.razorpayOverride &&
      typeof raw.razorpayOverride.keyId === 'string' &&
      typeof raw.razorpayOverride.keySecret === 'string'
        ? raw.razorpayOverride
        : null,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function normalizeLoadedCoordinatorHours(
  raw: Partial<PersistedCoordinatorHoursStore> | null | undefined
): PersistedCoordinatorHoursStore {
  const entries = Array.isArray(raw?.entries)
    ? raw.entries
        .map((item) => {
          const check = validateCoordinatorRowInput(item || {});
          if (!check.ok) return null;
          return {
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim().slice(0, 64)
                : `coord_${crypto.randomBytes(6).toString('hex')}`,
            ...check.value,
            updatedAt:
              typeof item.updatedAt === 'string' && item.updatedAt.trim()
                ? item.updatedAt.trim().slice(0, 40)
                : new Date().toISOString(),
          } satisfies CoordinatorHourEntry;
        })
        .filter((x): x is CoordinatorHourEntry => x !== null)
    : [];
  return {
    entries,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

function normalizeLoadedVisitorAnalytics(
  raw: Partial<PersistedVisitorAnalytics> | null | undefined
): PersistedVisitorAnalytics {
  if (!raw || typeof raw !== 'object') {
    return createEmptyVisitorAnalytics();
  }
  return {
    totalVisits: Math.max(0, Number(raw.totalVisits || 0)),
    uniqueVisitors: Math.max(0, Number(raw.uniqueVisitors || 0)),
    lastVisitAt: typeof raw.lastVisitAt === 'string' ? raw.lastVisitAt : null,
    knownVisitorIds: Array.isArray(raw.knownVisitorIds) ? raw.knownVisitorIds.map(String) : [],
    daily: raw.daily && typeof raw.daily === 'object' ? raw.daily : {},
  };
}

async function safeWriteJsonFile(targetPath: string, snapshot: string): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.promises.mkdir(dir, { recursive: true });
  const tmpPath = `${targetPath}.tmp`;
  try {
    await fs.promises.writeFile(tmpPath, snapshot, 'utf8');
    await fs.promises.rename(tmpPath, targetPath);
  } catch {
    await fs.promises.writeFile(targetPath, snapshot, 'utf8');
  }
}

export function createStoreManager(dataDir: string, options: StoreManagerOptions = {}) {
  const isVercel =
    options.isVercel ?? (Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_ENV));
  const unifiedJsonPath =
    options.unifiedJsonPath || (isVercel ? '/tmp/nss-data.json' : null);

  const rbacFilePath = path.join(dataDir, 'rbac-config.json');
  const cmsFilePath = path.join(dataDir, 'cms-store.json');
  const coordinatorHoursFilePath = path.join(dataDir, 'coordinator-hours.json');
  const analyticsFilePath = path.join(dataDir, 'visitor-analytics.json');
  const uploadsDir = isVercel ? '/tmp/nss-uploads' : path.join(dataDir, 'uploads');
  const inMemoryUploads = new Map<string, Buffer>();

  const readJsonIfExists = <T>(filePath: string): T | null => {
    try {
      if (!fs.existsSync(filePath)) return null;
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
    } catch {
      return null;
    }
  };

  const resolveLegacyFile = (filename: string): string | null => {
    const primary = path.join(dataDir, filename);
    try {
      if (fs.existsSync(primary)) return primary;
    } catch {
      // Ignore unreadable primary path
    }
    if (options.seedDataDir) {
      const seeded = path.join(options.seedDataDir, filename);
      try {
        if (fs.existsSync(seeded)) return seeded;
      } catch {
        // Ignore unreadable seed path
      }
    }
    return null;
  };

  const envSigningSecret = resolveEnvSigningSecret(options.projectId);
  const unifiedSnapshot = unifiedJsonPath
    ? readJsonIfExists<Partial<PersistedUnifiedData>>(unifiedJsonPath)
    : null;

  const rawRbac =
    unifiedSnapshot?.rbacConfig ||
    (() => {
      const p = resolveLegacyFile('rbac-config.json');
      return p ? readJsonIfExists<Partial<PersistedRbacConfig>>(p) : null;
    })();
  const { config: rbacConfig, hasPersistedSecret } = normalizeLoadedRbacConfig(
    rawRbac,
    envSigningSecret,
    options.fallbackSigningSecret
  );
  if (
    !unifiedJsonPath &&
    !envSigningSecret &&
    !hasPersistedSecret &&
    !isVercel &&
    !options.fallbackSigningSecret
  ) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(rbacFilePath, JSON.stringify(rbacConfig), 'utf8');
    } catch {
      // In-memory fallback when directory is not writable
    }
  }

  const rawCms =
    unifiedSnapshot?.cmsStore ||
    (() => {
      const p = resolveLegacyFile('cms-store.json');
      return p ? readJsonIfExists<Partial<PersistedCmsStore>>(p) : null;
    })();
  const cmsStore = normalizeLoadedCmsStore(rawCms);

  const rawCoordinatorHours =
    unifiedSnapshot?.coordinatorHours ||
    (() => {
      const p = resolveLegacyFile('coordinator-hours.json');
      return p ? readJsonIfExists<Partial<PersistedCoordinatorHoursStore>>(p) : null;
    })();
  const coordinatorHours = normalizeLoadedCoordinatorHours(rawCoordinatorHours);

  const rawVisitorAnalytics =
    unifiedSnapshot?.visitorAnalytics ||
    (() => {
      const p = resolveLegacyFile('visitor-analytics.json');
      return p ? readJsonIfExists<Partial<PersistedVisitorAnalytics>>(p) : null;
    })();
  const visitorAnalytics = normalizeLoadedVisitorAnalytics(rawVisitorAnalytics);

  let unifiedQueue: Promise<void> = Promise.resolve();
  let rbacQueue: Promise<void> = Promise.resolve();
  let cmsQueue: Promise<void> = Promise.resolve();
  let coordinatorHoursQueue: Promise<void> = Promise.resolve();
  let analyticsQueue: Promise<void> = Promise.resolve();

  const persistUnifiedSnapshot = (): Promise<void> => {
    if (!unifiedJsonPath) return Promise.resolve();
    const unifiedData: PersistedUnifiedData = {
      rbacConfig,
      cmsStore,
      coordinatorHours,
      visitorAnalytics,
      updatedAt: new Date().toISOString(),
    };
    const snapshot = JSON.stringify(unifiedData);
    unifiedQueue = unifiedQueue
      .then(() => safeWriteJsonFile(unifiedJsonPath, snapshot))
      .catch((err) => {
        console.warn('Unified JSON store write skipped (using in-memory fallback):', err);
      });
    return unifiedQueue;
  };

  const persistRbac = (): Promise<void> => {
    rbacConfig.updatedAt = new Date().toISOString();
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(rbacConfig);
    rbacQueue = rbacQueue
      .then(() => safeWriteJsonFile(rbacFilePath, snapshot))
      .catch((err) => console.error('Failed to persist RBAC config:', err));
    return rbacQueue;
  };

  const persistCms = (): Promise<void> => {
    cmsStore.updatedAt = new Date().toISOString();
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(cmsStore);
    cmsQueue = cmsQueue
      .then(() => safeWriteJsonFile(cmsFilePath, snapshot))
      .catch((err) => console.error('Failed to persist CMS store:', err));
    return cmsQueue;
  };

  const persistCoordinatorHours = (): Promise<void> => {
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(coordinatorHours);
    coordinatorHoursQueue = coordinatorHoursQueue
      .then(() => safeWriteJsonFile(coordinatorHoursFilePath, snapshot))
      .catch((err) => console.error('Failed to persist coordinator hours store:', err));
    return coordinatorHoursQueue;
  };

  const persistVisitorAnalytics = (): Promise<void> => {
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(visitorAnalytics);
    analyticsQueue = analyticsQueue
      .then(() => safeWriteJsonFile(analyticsFilePath, snapshot))
      .catch((err) => console.error('Failed to persist visitor analytics:', err));
    return analyticsQueue;
  };

  const upsertCollectionItem = (
    collectionName: string,
    id: string | null,
    payload: Record<string, unknown>
  ): Record<string, unknown> & { id: string } => {
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      throw new Error(`Unsupported collection: ${collectionName}`);
    }
    const list = cmsStore.collections[collectionName] || [];
    const nowIso = new Date().toISOString();
    const cleanId =
      id && /^[a-zA-Z0-9_-]{1,128}$/.test(id.trim())
        ? id.trim()
        : `${collectionName.slice(0, 4)}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

    const idx = list.findIndex((item) => item.id === cleanId);
    let saved: Record<string, unknown> & { id: string };
    if (idx >= 0) {
      saved = {
        ...list[idx],
        ...payload,
        id: cleanId,
        updatedAt: nowIso,
      };
      list[idx] = saved;
    } else {
      saved = {
        ...payload,
        id: cleanId,
        createdAt: payload.createdAt || nowIso,
        updatedAt: nowIso,
      };
      list.unshift(saved);
    }
    cmsStore.collections[collectionName] = list;
    if (Array.isArray(cmsStore.deletedIds[collectionName])) {
      cmsStore.deletedIds[collectionName] = cmsStore.deletedIds[collectionName].filter(
        (delId) => delId !== cleanId
      );
    }
    return saved;
  };

  const deleteCollectionItem = (collectionName: string, id: string): void => {
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      throw new Error(`Unsupported collection: ${collectionName}`);
    }
    const cleanId = id.trim();
    if (!cleanId) return;
    const list = cmsStore.collections[collectionName] || [];
    cmsStore.collections[collectionName] = list.filter((item) => item.id !== cleanId);
    const deleted = new Set(cmsStore.deletedIds[collectionName] || []);
    deleted.add(cleanId);
    cmsStore.deletedIds[collectionName] = Array.from(deleted);
  };

  const saveUploadedFile = async (filename: string, buffer: Buffer): Promise<string> => {
    const safeName = path.basename(filename);
    inMemoryUploads.set(safeName, buffer);
    try {
      await fs.promises.mkdir(uploadsDir, { recursive: true });
      await fs.promises.writeFile(path.join(uploadsDir, safeName), buffer);
    } catch (err) {
      console.warn('Upload disk write skipped (using in-memory fallback):', err);
    }
    return `/uploads/${safeName}`;
  };

  const readUploadedFile = (filename: string): Buffer | null => {
    const safeName = path.basename(filename);
    const targetPath = path.join(uploadsDir, safeName);
    try {
      if (fs.existsSync(targetPath)) {
        return fs.readFileSync(targetPath);
      }
    } catch {
      // Fallback to in-memory buffer
    }
    return inMemoryUploads.get(safeName) || null;
  };

  return {
    uploadsDir,
    unifiedJsonPath,
    rbacConfig,
    cmsStore,
    coordinatorHours,
    visitorAnalytics,
    persistRbac,
    persistCms,
    persistCoordinatorHours,
    persistVisitorAnalytics,
    upsertCollectionItem,
    deleteCollectionItem,
    saveUploadedFile,
    readUploadedFile,
  };
}
