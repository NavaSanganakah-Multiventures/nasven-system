// NASVEN Consult — API client with OIDC token storage and refresh.
//
// Two bases:
//   apiCall()  -> /api/v1/astrology  (marketplace APIs)
//   coreCall() -> /api/v1            (central auth gateway)
// In the browser both go through the same-origin rewrite; on the server the
// NASVEN_API_ORIGIN/INTERNAL_BACKEND_URL origin is used directly.

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

export const AUTH_EVENT = 'consult-auth-changed';

function origin(): string {
  if (typeof window !== 'undefined') return '';
  return (process.env.NASVEN_API_ORIGIN || process.env.INTERNAL_BACKEND_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
}

export function getApiBase(): string {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1/astrology';
  }
  return `${origin()}/api/v1/astrology`;
}

// ---------------------------------------------------------------------------
// Token storage (consult-scoped keys; the backend also sets HttpOnly SSO
// cookies on .nasven.com, but tokens here keep API calls fast and explicit)
// ---------------------------------------------------------------------------

const ACCESS_KEY = 'consult_access_token';
// Legacy only: refresh tokens are no longer persisted (HttpOnly cookie, P2).
// The key is still removed on sign-out and after a successful cookie refresh
// so pre-migration copies do not linger in browsers.
const REFRESH_KEY = 'consult_refresh_token';
const ID_KEY = 'consult_id_token';
const USER_KEY = 'consult_user';
const DEVICE_ID_KEY = 'nasven_device_id';

function lsGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage blocked */
  }
}

function lsRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* storage blocked */
  }
}

function emitAuthChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(AUTH_EVENT));
}

/**
 * Stable per-browser device id for the "logged-in devices" screen. Not a
 * credential: the server uses it only to group sessions and replace the
 * previous session when this browser signs in again (#586).
 */
export function getDeviceId(): string | null {
  if (typeof window === 'undefined') return null;
  const existing = lsGet(DEVICE_ID_KEY);
  if (existing && /^[A-Za-z0-9._:-]{8,128}$/.test(existing)) return existing;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  lsSet(DEVICE_ID_KEY, generated);
  return generated;
}

function deviceHeaders(): Record<string, string> {
  const deviceId = getDeviceId();
  return deviceId ? { 'X-Device-Id': deviceId, 'X-Client-Platform': 'web' } : {};
}

// Access token lives in memory only (P2): never persisted, so script/storage
// theft cannot read it. On reload it is re-minted from the HttpOnly refresh
// cookie by refreshAuthSession(). Pre-migration localStorage copies are
// purged whenever a new token is set or state is cleared.
// Bumped whenever the signed-in identity changes underneath an in-flight
// refresh (sign-out clear, fresh sign-in): the refresh then discards its
// result instead of resurrecting/clobbering the newer identity.
let memoryAccessToken: string | null = null;
let authGeneration = 0;

export function bumpAuthGeneration(): void {
  authGeneration += 1;
}

export const getAccessToken = (): string | null => {
  // Server components import this module: never hand out module state there
  // (a long-running isolate could otherwise leak it across requests).
  if (typeof window === 'undefined') return null;
  return memoryAccessToken;
};
export const getIdToken = (): string | null => lsGet(ID_KEY);

export function setAccessToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  memoryAccessToken = token;
  // Purge any pre-migration persisted copy either way.
  lsRemove(ACCESS_KEY);
  emitAuthChange();
}

/** Removes a pre-migration stored refresh token, if one is still around. */
export function clearLegacyRefreshToken(): void {
  lsRemove(REFRESH_KEY);
}

/** Reads a pre-migration stored refresh token, for logout revocation only. */
export const getLegacyRefreshToken = (): string | null => lsGet(REFRESH_KEY);

export function setIdToken(token: string | null): void {
  if (token) lsSet(ID_KEY, token);
  else lsRemove(ID_KEY);
}

export function getStoredUser<T>(): T | null {
  const raw = lsGet(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function setStoredUser<T>(user: T | null): void {
  if (user) lsSet(USER_KEY, JSON.stringify(user));
  else lsRemove(USER_KEY);
}

export function clearAuthState(): void {
  // Only notify when something was actually present: refreshAuthSession()
  // clears state on definitive rejection, and AuthProvider re-runs fetchMe on
  // every AUTH_EVENT — emitting unconditionally there would loop forever
  // (refresh -> 401 -> clear -> event -> refresh -> ...).
  const hadState =
    memoryAccessToken !== null ||
    lsGet(ACCESS_KEY) !== null ||
    lsGet(REFRESH_KEY) !== null ||
    lsGet(ID_KEY) !== null ||
    lsGet(USER_KEY) !== null;
  authGeneration += 1;
  memoryAccessToken = null;
  lsRemove(ACCESS_KEY);
  lsRemove(REFRESH_KEY);
  lsRemove(ID_KEY);
  lsRemove(USER_KEY);
  if (hadState) emitAuthChange();
}

// ---------------------------------------------------------------------------
// Refresh: rotate the 15-minute access token via the HttpOnly refresh cookie.
// The refresh token itself never touches localStorage: the browser sends the
// cookie automatically (credentials: 'include') and the server rotates it,
// re-issuing cookies on POST /auth/refresh. Concurrent callers share one
// in-flight refresh. Only a definitive rejection clears local state.
// ---------------------------------------------------------------------------

let refreshInFlight: Promise<string | null> | null = null;

export async function refreshAuthSession(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const generationAtStart = authGeneration;
    try {
      const res = await fetch(`${origin()}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...deviceHeaders() },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.success && body.data?.accessToken) {
        // A sign-out or fresh sign-in happened mid-flight: this result
        // belongs to the previous identity — never write it back.
        if (generationAtStart !== authGeneration) return memoryAccessToken;
        setAccessToken(String(body.data.accessToken));
        // Cookie refresh succeeded: drop any legacy stored refresh token.
        lsRemove(REFRESH_KEY);
        return String(body.data.accessToken);
      }
      if (res.status === 401 || res.status === 403) {
        // Refresh cookie definitively rejected — the session is over.
        // (Generation guard: never wipe a fresher sign-in's state.)
        if (generationAtStart === authGeneration) clearAuthState();
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

// ---------------------------------------------------------------------------
// Calls
// ---------------------------------------------------------------------------

async function request<T>(
  base: string,
  path: string,
  init: RequestInit,
  auth: 'public' | 'bearer' | 'optional'
): Promise<ApiEnvelope<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...deviceHeaders(),
    ...((init.headers as Record<string, string>) ?? {}),
  };
  const token = getAccessToken();
  if ((auth === 'bearer' || auth === 'optional') && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const doFetch = () =>
    fetch(`${base}${path}`, { ...init, headers, credentials: 'include' });

  try {
    let res = await doFetch();

    // Expired access token: rotate once (via cookie) and retry the request.
    if (res.status === 401 && auth !== 'public') {
      const fresh = await refreshAuthSession();
      if (fresh) {
        headers.Authorization = `Bearer ${fresh}`;
        res = await doFetch();
      }
    }

    const body = await res.json().catch(() => null);
    if (res.ok && body?.success) {
      return { success: true, data: body.data as T };
    }
    return {
      success: false,
      error: {
        code: body?.error?.code ?? (res.status === 401 ? 'SESSION_REQUIRED' : 'API_ERROR'),
        message: body?.error?.message ?? 'सर्वर त्रुटि।',
      },
    };
  } catch {
    return { success: false, error: { code: 'NETWORK', message: 'नेटवर्क त्रुटि — कृपया पुनः प्रयास करें।' } };
  }
}

/** Marketplace APIs under /api/v1/astrology. */
export function apiCall<T>(
  path: string,
  init: RequestInit = {},
  auth: 'public' | 'bearer' | 'optional' = 'public'
): Promise<ApiEnvelope<T>> {
  return request<T>(getApiBase(), path, init, auth);
}

/** Central auth gateway under /api/v1/auth. */
export function coreCall<T>(
  path: string,
  init: RequestInit = {},
  auth: 'public' | 'bearer' | 'optional' = 'public'
): Promise<ApiEnvelope<T>> {
  const base = typeof window !== 'undefined' ? '/api/v1' : `${origin()}/api/v1`;
  return request<T>(base, path, init, auth);
}
