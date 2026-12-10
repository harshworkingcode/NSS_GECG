import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  normalizeAdminPermissionMap,
  type AdminPermissionMap,
} from './src/utils/adminPermissions.ts';
import {
  resolveStatelessSigningSecret,
  type AdminAccountRecord,
  type SuperadminSetupRecord,
} from './src/utils/rbacAuth.ts';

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

export interface StoreManagerOptions {
  fallbackSigningSecret?: string;
  seedDataDir?: string;
  projectId?: string;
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

export function createStoreManager(dataDir: string, options: StoreManagerOptions = {}) {
  const rbacFilePath = path.join(dataDir, 'rbac-config.json');
  const cmsFilePath = path.join(dataDir, 'cms-store.json');
  const uploadsDir = path.join(dataDir, 'uploads');
  const isVercel = Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_ENV);

  const resolveReadableFile = (filename: string): string | null => {
    const primary = path.join(dataDir, filename);
    if (fs.existsSync(primary)) return primary;
    if (options.seedDataDir) {
      const seeded = path.join(options.seedDataDir, filename);
      if (fs.existsSync(seeded)) return seeded;
    }
    return null;
  };

  const loadRbacConfig = (): PersistedRbacConfig => {
    const envSigningSecret = resolveEnvSigningSecret(options.projectId);
    try {
      const existingPath = resolveReadableFile('rbac-config.json');
      if (existingPath) {
        const raw = JSON.parse(fs.readFileSync(existingPath, 'utf8')) as Partial<PersistedRbacConfig>;
        const persistedSecret =
          typeof raw.tokenSigningSecret === 'string' && raw.tokenSigningSecret.length >= 64
            ? raw.tokenSigningSecret
            : null;
        const secret =
          envSigningSecret ||
          persistedSecret ||
          (options.fallbackSigningSecret && options.fallbackSigningSecret.length >= 64
            ? options.fallbackSigningSecret
            : crypto.randomBytes(32).toString('hex'));
        const config: PersistedRbacConfig = {
          tokenSigningSecret: secret,
          superadminSetup: raw.superadminSetup || null,
          adminAccounts: Array.isArray(raw.adminAccounts) ? raw.adminAccounts : [],
          adminPermissions: normalizeAdminPermissionMap(
            raw.adminPermissions,
            DEFAULT_ADMIN_PERMISSIONS
          ),
          updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
        };
        if (!envSigningSecret && !persistedSecret && !isVercel && !options.fallbackSigningSecret) {
          try {
            fs.mkdirSync(dataDir, { recursive: true });
            fs.writeFileSync(rbacFilePath, JSON.stringify(config), 'utf8');
          } catch {
            // Memory/deterministic fallback if directory is read-only
          }
        }
        return config;
      }
    } catch {
      // Initialize fresh config on read error
    }
    const freshSecret =
      envSigningSecret ||
      (options.fallbackSigningSecret && options.fallbackSigningSecret.length >= 64
        ? options.fallbackSigningSecret
        : crypto.randomBytes(32).toString('hex'));
    const fresh: PersistedRbacConfig = {
      tokenSigningSecret: freshSecret,
      superadminSetup: null,
      adminAccounts: [],
      adminPermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      updatedAt: new Date().toISOString(),
    };
    if (!envSigningSecret && !isVercel && !options.fallbackSigningSecret) {
      try {
        fs.mkdirSync(dataDir, { recursive: true });
        fs.writeFileSync(rbacFilePath, JSON.stringify(fresh), 'utf8');
      } catch {
        // Memory fallback if directory not writable
      }
    }
    return fresh;
  };

  const loadCmsStore = (): PersistedCmsStore => {
    const emptyCollections: Record<string, Array<Record<string, unknown> & { id: string }>> = {};
    for (const col of ALL_CMS_COLLECTIONS) {
      emptyCollections[col] = [];
    }
    try {
      const existingPath = resolveReadableFile('cms-store.json');
      if (existingPath) {
        const raw = JSON.parse(fs.readFileSync(existingPath, 'utf8')) as Partial<PersistedCmsStore>;
        const mergedCols = { ...emptyCollections };
        if (raw.collections && typeof raw.collections === 'object') {
          for (const col of ALL_CMS_COLLECTIONS) {
            if (Array.isArray(raw.collections[col])) {
              mergedCols[col] = raw.collections[col] as Array<Record<string, unknown> & { id: string }>;
            }
          }
        }
        return {
          siteContent: raw.siteContent && typeof raw.siteContent === 'object' ? raw.siteContent : {},
          collections: mergedCols,
          deletedIds: raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {},
          razorpayOverride:
            raw.razorpayOverride &&
            typeof raw.razorpayOverride.keyId === 'string' &&
            typeof raw.razorpayOverride.keySecret === 'string'
              ? raw.razorpayOverride
              : null,
          updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
        };
      }
    } catch {
      // Fresh CMS store
    }
    return {
      siteContent: {},
      collections: emptyCollections,
      deletedIds: {},
      razorpayOverride: null,
      updatedAt: new Date().toISOString(),
    };
  };

  const rbacConfig = loadRbacConfig();
  const cmsStore = loadCmsStore();
  let rbacQueue: Promise<void> = Promise.resolve();
  let cmsQueue: Promise<void> = Promise.resolve();

  const persistRbac = (): Promise<void> => {
    rbacConfig.updatedAt = new Date().toISOString();
    const snapshot = JSON.stringify(rbacConfig);
    rbacQueue = rbacQueue
      .then(async () => {
        await fs.promises.mkdir(dataDir, { recursive: true });
        const tmp = `${rbacFilePath}.tmp`;
        await fs.promises.writeFile(tmp, snapshot, 'utf8');
        await fs.promises.rename(tmp, rbacFilePath);
      })
      .catch((err) => console.error('Failed to persist RBAC config:', err));
    return rbacQueue;
  };

  const persistCms = (): Promise<void> => {
    cmsStore.updatedAt = new Date().toISOString();
    const snapshot = JSON.stringify(cmsStore);
    cmsQueue = cmsQueue
      .then(async () => {
        await fs.promises.mkdir(dataDir, { recursive: true });
        const tmp = `${cmsFilePath}.tmp`;
        await fs.promises.writeFile(tmp, snapshot, 'utf8');
        await fs.promises.rename(tmp, cmsFilePath);
      })
      .catch((err) => console.error('Failed to persist CMS store:', err));
    return cmsQueue;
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
    // Remove from deletedIds if re-created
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
    await fs.promises.mkdir(uploadsDir, { recursive: true });
    const targetPath = path.join(uploadsDir, path.basename(filename));
    await fs.promises.writeFile(targetPath, buffer);
    return `/uploads/${path.basename(filename)}`;
  };

  return {
    uploadsDir,
    rbacConfig,
    cmsStore,
    persistRbac,
    persistCms,
    upsertCollectionItem,
    deleteCollectionItem,
    saveUploadedFile,
  };
}
