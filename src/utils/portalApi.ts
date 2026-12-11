// Authenticated API client helpers for /admin and /superadmin portals.
// Tokens are kept strictly in memory (plus server-issued HttpOnly cookie) and never stored in localStorage.

export type ActivePortalRole = 'admin' | 'superadmin';
export type FirebaseIdTokenProvider = () => Promise<string | null>;

let inMemoryPortalToken: string | null = null;
let inMemoryPortalRole: ActivePortalRole | null = null;
let firebaseIdTokenProvider: FirebaseIdTokenProvider | null = null;

export function setInMemoryPortalToken(
  token: string | null,
  role?: ActivePortalRole | null
): void {
  inMemoryPortalToken = token && token.trim() ? token.trim() : null;
  if (role !== undefined) {
    inMemoryPortalRole = role;
  } else if (!inMemoryPortalToken) {
    inMemoryPortalRole = null;
  }
}

export function setInMemoryPortalRole(role: ActivePortalRole | null): void {
  inMemoryPortalRole = role;
}

export function getInMemoryPortalToken(): string | null {
  return inMemoryPortalToken;
}

export function getInMemoryPortalRole(): ActivePortalRole | null {
  return inMemoryPortalRole;
}

export function setFirebaseIdTokenProvider(provider: FirebaseIdTokenProvider | null): void {
  firebaseIdTokenProvider = provider;
}

export async function getFreshFirebaseIdToken(): Promise<string | null> {
  if (!firebaseIdTokenProvider) return null;
  try {
    const token = await firebaseIdTokenProvider();
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

function shouldAttachLiveFirebaseIdToken(url: string): boolean {
  if (inMemoryPortalRole === 'superadmin') return false;
  if (
    url.startsWith('/api/admin/') &&
    !url.startsWith('/api/admin/login') &&
    !url.startsWith('/api/admin/auth/') &&
    !url.startsWith('/api/admin/bootstrap-policy') &&
    !url.startsWith('/api/admin/authorize-bootstrap') &&
    !url.startsWith('/api/admin/verify-session')
  ) {
    return true;
  }
  if (
    url.startsWith('/api/coordinator/hours') ||
    url.startsWith('/api/analytics/admin-details') ||
    url.startsWith('/api/auth/session')
  ) {
    return true;
  }
  return false;
}

export async function portalFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-NSS-Portal', '1');
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryPortalToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryPortalToken}`);
  }
  if (!headers.has('X-Firebase-ID-Token') && shouldAttachLiveFirebaseIdToken(url)) {
    const liveIdToken = await getFreshFirebaseIdToken();
    if (liveIdToken) {
      headers.set('X-Firebase-ID-Token', liveIdToken);
    }
  }

  const resp = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    const err = new Error(data?.error || `Request failed (${resp.status})`) as Error & {
      status?: number;
    };
    err.status = resp.status;
    throw err;
  }
  return data;
}

export async function uploadPortalImageFile(
  file: File,
  section: string,
  scope: 'admin' | 'superadmin' = 'admin'
): Promise<string> {
  const allowsPdf = section === 'notices' || section === 'activities';
  const validImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const isImage = validImageTypes.includes(file.type);
  const isPdf = allowsPdf && file.type === 'application/pdf';

  if (!isImage && !isPdf) {
    throw new Error(
      allowsPdf
        ? 'Unsupported file type. Select a JPG, PNG, WebP image or PDF document.'
        : 'Unsupported image type. Select a JPG, PNG, or WebP file.'
    );
  }

  const maxBytes = isPdf ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(isPdf ? 'PDF file must be 10 MB or less.' : 'Image file must be 5 MB or less.');
  }

  const dataBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Unable to read selected file.'));
    reader.readAsDataURL(file);
  });

  const endpoint = scope === 'superadmin' ? '/api/superadmin/upload' : '/api/admin/upload';
  const res = await portalFetch<{ url: string }>(endpoint, {
    method: 'POST',
    body: JSON.stringify({
      mimeType: file.type,
      dataBase64,
      section,
    }),
  });
  return res.url;
}
