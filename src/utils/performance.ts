export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class QueryCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;
  private readonly storagePrefix: string;

  constructor(maxEntries = 80, storagePrefix = 'nss_cache:') {
    this.maxEntries = maxEntries;
    this.storagePrefix = storagePrefix;
  }

  get<T>(key: string, now = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (entry) {
      if (entry.expiresAt > now) {
        return entry.value as T;
      }
      this.store.delete(key);
    }

    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const raw = window.sessionStorage.getItem(`${this.storagePrefix}${key}`);
        if (raw) {
          const parsed = JSON.parse(raw) as CacheEntry<T>;
          if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now) {
            this.setMemory(key, parsed.value, parsed.expiresAt);
            return parsed.value;
          }
          window.sessionStorage.removeItem(`${this.storagePrefix}${key}`);
        }
      } catch {
        // Ignore storage read errors in restricted contexts
      }
    }

    return undefined;
  }

  private setMemory<T>(key: string, value: T, expiresAt: number): void {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt });
  }

  set<T>(key: string, value: T, ttlMs: number, now = Date.now()): void {
    if (ttlMs <= 0) return;
    const expiresAt = now + ttlMs;
    this.setMemory(key, value, expiresAt);

    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.setItem(
          `${this.storagePrefix}${key}`,
          JSON.stringify({ value, expiresAt })
        );
      } catch {
        // Ignore quota exceeded / private browsing errors
      }
    }
  }

  async getOrFetch<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }

    const existingPromise = this.inFlight.get(key);
    if (existingPromise) {
      return existingPromise as Promise<T>;
    }

    const promise = fetcher()
      .then((result) => {
        this.set(key, result, ttlMs);
        return result;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    return promise;
  }

  invalidate(prefix?: string): void {
    if (!prefix) {
      this.store.clear();
      this.inFlight.clear();
      if (typeof window !== 'undefined' && window.sessionStorage) {
        try {
          const toDelete: string[] = [];
          for (let i = 0; i < window.sessionStorage.length; i += 1) {
            const k = window.sessionStorage.key(i);
            if (k && k.startsWith(this.storagePrefix)) toDelete.push(k);
          }
          for (const k of toDelete) window.sessionStorage.removeItem(k);
        } catch {
          // Ignore storage error
        }
      }
      return;
    }

    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    for (const key of this.inFlight.keys()) {
      if (key.startsWith(prefix)) {
        this.inFlight.delete(key);
      }
    }
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const fullPrefix = `${this.storagePrefix}${prefix}`;
        const toDelete: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i += 1) {
          const k = window.sessionStorage.key(i);
          if (k && k.startsWith(fullPrefix)) toDelete.push(k);
        }
        for (const k of toDelete) window.sessionStorage.removeItem(k);
      } catch {
        // Ignore storage error
      }
    }
  }

  size(): number {
    return this.store.size;
  }
}

export interface PaginationResult<T> {
  visibleItems: T[];
  visibleCount: number;
  totalItems: number;
  hasMore: boolean;
  remainingCount: number;
}

export function paginateList<T>(items: readonly T[], limitCount: number): PaginationResult<T> {
  const safeLimit = Math.max(1, Math.floor(limitCount));
  const totalItems = items.length;
  const visibleItems = items.slice(0, safeLimit);
  const visibleCount = visibleItems.length;
  const remainingCount = Math.max(0, totalItems - visibleCount);
  return {
    visibleItems,
    visibleCount,
    totalItems,
    hasMore: remainingCount > 0,
    remainingCount,
  };
}

export interface ResponsiveImageSources {
  isOptimizedLocalAsset: boolean;
  fallbackSrc: string;
  webpSrcSet?: string;
  jpegSrcSet?: string;
}

const LOCAL_OPTIMIZED_IMAGE_REGEX = /^(\/src\/assets\/images\/[a-zA-Z0-9_-]+)\.(jpg|jpeg)$/i;

export function buildResponsiveImageSources(src: string): ResponsiveImageSources {
  const trimmed = (src || '').trim();
  const match = LOCAL_OPTIMIZED_IMAGE_REGEX.exec(trimmed);
  if (!match) {
    return {
      isOptimizedLocalAsset: false,
      fallbackSrc: trimmed,
    };
  }
  const stem = match[1];
  return {
    isOptimizedLocalAsset: true,
    fallbackSrc: `${stem}.jpg`,
    webpSrcSet: `${stem}-640w.webp 640w, ${stem}.webp 1280w`,
    jpegSrcSet: `${stem}-640w.jpg 640w, ${stem}.jpg 1280w`,
  };
}

export interface NetworkConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function isLowBandwidthConnection(conn?: NetworkConnectionLike | null): boolean {
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g';
}

export function resolveAdaptivePageSize(
  desktopDefault: number,
  conn?: NetworkConnectionLike | null
): number {
  const safeDefault = Math.max(2, Math.floor(desktopDefault));
  if (isLowBandwidthConnection(conn)) {
    return Math.max(2, Math.ceil(safeDefault / 2));
  }
  return safeDefault;
}
