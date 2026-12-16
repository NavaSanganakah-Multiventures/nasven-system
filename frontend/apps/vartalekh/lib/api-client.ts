// VartaLekh — central API client (NASVEN gateway + vartalekh module).
//
// Adapted from frontend/apps/astrology/lib/api-client.ts: same storage keys
// (nasven_ prefix + app-scoped mirror), same refresh/session-expired rules.
// Browser calls use same-origin /api/v1/... paths that next.config rewrites
// to NASVEN_API_ORIGIN, so no CORS and no baked-in origin choice in the UI.
// Server components read the same env chain as astrology.

import type { AuthUser } from './types';

function getServerApiOrigin(): string {
  const serverOrigin =
    process.env.NASVEN_API_ORIGIN ||
    process.env.INTERNAL_BACKEND_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://api.nasven.com' : 'http://127.0.0.1:3000');
  return serverOrigin.replace(/\/+$/, '');
}

export function getCoreApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_CORE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';
  }
  return `${getServerApiOrigin()}/api/v1`;
}

export function getVartalekhApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_VARTALEKH_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1/vartalekh';
  }
  return `${getServerApiOrigin()}/api/v1/vartalekh`;
}

// Storage access can throw (Safari private mode, blocked site data); every
// access goes through these guards so hydration never crashes (astrology).
function lsGet(key: string): string | null {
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

// Storage keys scoped to @nasven/vartalekh, mirrored to the shared nasven_*
// keys so SSO hydration/refresh behaves exactly like the astrology app.
const APP_ACCESS_TOKEN_KEY = 'vartalekh_access_token';
const NASVEN_ACCESS_TOKEN_KEY = 'nasven_access_token';
const APP_REFRESH_TOKEN_KEY = 'vartalekh_refresh_token';
const NASVEN_REFRESH_TOKEN_KEY = 'nasven_refresh_token';
const APP_ID_TOKEN_KEY = 'vartalekh_id_token';
const USER_KEY = 'vartalekh_user';
const DEVICE_ID_KEY = 'nasven_device_id';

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

function clearLegacyCookie(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const base = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
    document.cookie = base;
    const host = window.location.hostname.toLowerCase();
    if (host === 'nasven.com' || host.endsWith('.nasven.com')) {
      document.cookie = `${base}; Domain=.nasven.com; Secure`;
    }
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Auth state storage (central OIDC tokens)
// ---------------------------------------------------------------------------
// Access token lives in memory only (P2): never persisted, so script/storage
// theft cannot read it. On reload it is re-minted from the HttpOnly refresh
// cookie by refreshAuthSession() (fetchMe/AuthProvider bootstrap). The
// cross-app nasven_* mirror key is no longer read either: cookie bootstrap
// replaces it. Pre-migration persisted copies are purged on set/clear.
let memoryAccessToken: string | null = null;

export const getAccessToken = (): string | null => {
  // Server components import this module: never hand out module state there
  // (a long-running isolate could otherwise leak a token across requests).
  if (typeof window === 'undefined') return null;
  return memoryAccessToken;
};

export const setAccessToken = (token: string | null): void => {
  if (typeof window === 'undefined') return;
  memoryAccessToken = token;
  lsRemove(APP_ACCESS_TOKEN_KEY);
  lsRemove(NASVEN_ACCESS_TOKEN_KEY);
};

// Legacy only: refresh tokens are no longer persisted (HttpOnly cookie, P2).
// The keys are still removed on sign-out and after a successful cookie
// refresh / OIDC exchange so pre-migration copies do not linger.
// NOTE: no document.cookie expiry here — the server-set HttpOnly cookie has
// the same name/domain/path, and a JS expiry write would delete the live
// rotated credential. The server overwrites the cookie on login/refresh and
// expires it itself on logout.
export const clearLegacyRefreshToken = (): void => {
  if (typeof window === 'undefined') return;
  lsRemove(APP_REFRESH_TOKEN_KEY);
  lsRemove(NASVEN_REFRESH_TOKEN_KEY);
};

/** Reads a pre-migration stored refresh token, for logout revocation only. */
export const getLegacyRefreshToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return lsGet(APP_REFRESH_TOKEN_KEY) || lsGet(NASVEN_REFRESH_TOKEN_KEY);
};

export const setIdToken = (token: string | null): void => {
  if (typeof window === 'undefined') return;
  if (token) lsSet(APP_ID_TOKEN_KEY, token);
  else lsRemove(APP_ID_TOKEN_KEY);
};

export const getStoredUser = <T>(): T | null => {
  if (typeof window === 'undefined') return null;
  const raw = lsGet(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const setStoredUser = <T>(user: T | null) => {
  if (typeof window === 'undefined') return;
  if (user) lsSet(USER_KEY, JSON.stringify(user));
  else lsRemove(USER_KEY);
};

export const AUTH_EVENT = 'nasven_auth_event';

// Bumped whenever the signed-in identity changes underneath an in-flight
// refresh (sign-out clear, fresh OIDC sign-in). refreshAuthSession captures
// the generation at start and refuses to apply its result (store or clear)
// if the generation moved — the old stored-token equality guard's job.
let authGeneration = 0;

export function bumpAuthGeneration(): void {
  authGeneration += 1;
}

function announceAuthChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export const clearAuthStateSilent = () => {
  // Invalidate any in-flight cookie refresh: its result belongs to the
  // session that is ending now (sign-out / definitive rejection elsewhere).
  authGeneration += 1;
  setAccessToken(null);
  clearLegacyRefreshToken();
  setIdToken(null);
  if (typeof window !== 'undefined') lsRemove('nasven_id_token');
  setStoredUser(null);
};

export const clearAuthState = () => {
  // Only announce when something was actually present: refreshAuthSession()
  // clears state on definitive rejection and AuthProvider re-checks on every
  // AUTH_EVENT — emitting unconditionally there would loop forever
  // (refresh -> 401 -> clear -> event -> refreshUser -> refresh -> ...).
  const hadState =
    getAccessToken() !== null ||
    lsGet(APP_REFRESH_TOKEN_KEY) !== null ||
    lsGet(NASVEN_REFRESH_TOKEN_KEY) !== null ||
    lsGet(APP_ID_TOKEN_KEY) !== null ||
    (typeof window !== 'undefined' ? lsGet('nasven_id_token') : null) !== null ||
    (typeof window !== 'undefined' ? lsGet(USER_KEY) : null) !== null;
  clearAuthStateSilent();
  if (hadState) announceAuthChange();
};

// ---------------------------------------------------------------------------
// Central session-expiry signal (same contract as astrology)
// ---------------------------------------------------------------------------
export const SESSION_EXPIRED_EVENT = 'nasven_session_expired';

export function notifySessionExpired(returnTo?: string): void {
  if (typeof window === 'undefined') return;
  const target = returnTo || `${window.location.pathname}${window.location.search}`;
  window.dispatchEvent(
    new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { returnTo: target } })
  );
}

/**
 * Login/register/password-recovery live on account.nasven.com; this app only
 * consumes the SSO session. Builds the local /login handoff with a safe
 * same-origin return path (never back to an auth screen).
 */
function safeNextPath(next?: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\') || /[\u0000-\u001F\u007F]/.test(next)) return null;
  if (
    next === '/login' || next.startsWith('/login?') || next.startsWith('/login/') ||
    next === '/register' || next.startsWith('/register?') || next.startsWith('/register/') ||
    next === '/forgot-password' || next.startsWith('/forgot-password?') || next.startsWith('/forgot-password/') ||
    next.startsWith('/auth/callback')
  ) {
    return null;
  }
  return next;
}

export function getAccountOrigin(): string {
  const override = process.env.NEXT_PUBLIC_ACCOUNT_ORIGIN?.replace(/\/+$/, '');
  if (override) return override;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return 'http://localhost:3108';
  }
  return 'https://account.nasven.com';
}

export function buildLoginUrl(returnTo?: string, reason?: string): string {
  const params = new URLSearchParams();
  const next = safeNextPath(returnTo);
  if (next) params.set('next', next);
  if (reason) params.set('reason', reason);
  const query = params.toString();
  return `/login${query ? `?${query}` : ''}`;
}

// ---------------------------------------------------------------------------
// Central user normalization
// ---------------------------------------------------------------------------
/**
 * Central /auth/me and the vartalekh /profile may each wrap the user
 * differently ({user}, bare object, snake/camel flags). Normalize once so
 * dashboard pages can rely on `isSuperAdmin` and a display `role`.
 * Admin = central superadmin only; Artist comes from the vartalekh profile
 * role/artist_status; any other logged-in user is an author ("Editor").
 */
export function normalizeAuthUser(raw: unknown): AuthUser {
  const src: Record<string, unknown> =
    raw && typeof raw === 'object' && 'user' in (raw as Record<string, unknown>) &&
    (raw as Record<string, unknown>).user && typeof (raw as Record<string, unknown>).user === 'object'
      ? ((raw as Record<string, unknown>).user as Record<string, unknown>)
      : ((raw as Record<string, unknown>) || {});

  const isSuperAdmin = Boolean(
    src.isSuperAdmin ?? src.is_superadmin ?? src.isAdminSuper ?? src.is_admin_super ?? false
  );
  const profileRole = typeof src.role === 'string' ? src.role : undefined;
  const artistStatus = (src.artist_status as string | null | undefined) ?? null;
  const role = isSuperAdmin
    ? 'Admin'
    : profileRole || (artistStatus ? 'Artist' : 'Editor');

  return {
    ...(src as AuthUser),
    id: String(src.id || ''),
    name: String(src.name || ''),
    email: String(src.email || ''),
    username: (src.username as string | null) ?? null,
    phone: (src.phone as string | null) ?? null,
    role,
    isSuperAdmin,
    is_superadmin: isSuperAdmin,
    artist_status: artistStatus,
    account_status: (src.account_status as string | null) ?? null,
  };
}

// ---------------------------------------------------------------------------
// Request wrapper: vartalekhFetch / coreFetch
//
// Returns a real Response whose JSON body is the *unwrapped* payload when the
// gateway envelope {success, data} is used, so pages keep their source
// parsing (res.ok / res.json() / res.text()). Error envelopes are reshaped to
// the source API's {error: "<message string>", code} form. Plain (non-
// envelope) backend responses pass through untouched either way.
// Both backend error shapes are handled: the vartalekh module returns raw
// {error: "<string>"} bodies, while central authMiddleware 401s arrive in
// the core envelope {success:false, error:{code,message}} — dispatch()
// refreshes/retries on the 401 status, then unwrap reshapes the body.
// ---------------------------------------------------------------------------
/** AI generation legitimately takes far longer than ordinary API calls
 * (real model inference, up to ~30s server-side per attempt). The default
 * 20s fetch timeout aborted those requests in the browser, surfacing as a
 * misleading "network error" — AI callers pass this longer budget. */
export const AI_REQUEST_TIMEOUT_MS = 90_000;

export async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = 20000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const callerSignal = init.signal;
  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
  }
}

function buildUrl(baseUrl: string, path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${cleanPath}`;
}

function withAuthHeader(init: RequestInit): Record<string, string> {
  const headers = new Headers(init.headers || undefined);
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (!isFormData && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  const deviceId = getDeviceId();
  if (deviceId && !headers.has('X-Device-Id')) headers.set('X-Device-Id', deviceId);
  if (deviceId && !headers.has('X-Client-Platform')) headers.set('X-Client-Platform', 'web');
  const token = getAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

async function unwrapEnvelope(res: Response): Promise<Response> {
  const text = await res.text().catch(() => '');
  if (!text) {
    return res.status === 204 || res.status === 304
      ? new Response(null, { status: res.status })
      : new Response('', { status: res.status, headers: { 'Content-Type': 'application/json' } });
  }
  try {
    const json = JSON.parse(text);
    if (json && typeof json === 'object' && 'success' in json) {
      if (json.success === true && 'data' in json) {
        return new Response(JSON.stringify(json.data), {
          status: res.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (json.success === false) {
        const message =
          (typeof json.error?.message === 'string' && json.error.message) ||
          (typeof json.error === 'string' && json.error) ||
          json.message ||
          'Request failed';
        const code = json.error?.code || json.code || 'REQUEST_FAILED';
        return new Response(JSON.stringify({ error: message, message, code }), {
          status: res.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
  } catch {
    /* plain text/HTML body: pass through below */
  }
  return new Response(text, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('content-type') || 'application/json' },
  });
}

let refreshPromise: Promise<string | null> | null = null;
let refreshWasRejected = false;

export function wasRefreshRejected(): boolean {
  return refreshWasRejected;
}

export async function refreshAuthSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    refreshWasRejected = false;
    const generationAtStart = authGeneration;
    try {
      const deviceId = getDeviceId();
      // Cookie-based refresh: the HttpOnly refresh cookie rides along
      // (credentials: 'include') and the server rotates it. No refresh token
      // is read from or written to web storage any more (P2).
      const res = await fetchWithTimeout(`${getCoreApiBaseUrl()}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(deviceId ? { 'X-Device-Id': deviceId, 'X-Client-Platform': 'web' } : {}),
        },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data?.accessToken) {
        // A sign-out or fresh sign-in happened mid-flight: this result
        // belongs to the previous identity — do not resurrect it.
        if (generationAtStart !== authGeneration) return null;
        const newAccessToken = String(json.data.accessToken);
        setAccessToken(newAccessToken);
        // Cookie refresh succeeded: drop any legacy stored refresh token.
        clearLegacyRefreshToken();
        return newAccessToken;
      }

      const definitive = res.status === 400 || res.status === 401 || res.status === 403;
      if (!definitive) {
        // 5xx / HTML body / timeout: gateway unwell, not a dead session.
        return null;
      }
      refreshWasRejected = true;
      if (generationAtStart === authGeneration) clearAuthState();
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function dispatch(
  baseUrl: string,
  path: string,
  init: RequestInit,
  retried = false,
  timeoutMs?: number
): Promise<Response> {
  const tokenBefore = getAccessToken();
  const res = await fetchWithTimeout(buildUrl(baseUrl, path), {
    ...init,
    headers: withAuthHeader(init),
  }, timeoutMs);

  if (res.status === 401 && !retried && tokenBefore) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      return dispatch(baseUrl, path, init, true, timeoutMs);
    }
    if (wasRefreshRejected() && (getAccessToken() === null || getAccessToken() === tokenBefore)) {
      clearAuthState();
      notifySessionExpired();
    }
  }

  return unwrapEnvelope(res);
}

/** Calls /api/v1/vartalekh<path> on the central gateway. Bearer is attached automatically when signed in. */
export function vartalekhFetch(
  path: string,
  init: RequestInit = {},
  options?: { timeoutMs?: number }
): Promise<Response> {
  return dispatch(getVartalekhApiBaseUrl(), path, init, false, options?.timeoutMs);
}

/** Calls /api/v1<path> on the central gateway (auth, storage, ...). */
export function coreFetch(
  path: string,
  init: RequestInit = {},
  options?: { timeoutMs?: number }
): Promise<Response> {
  return dispatch(getCoreApiBaseUrl(), path, init, false, options?.timeoutMs);
}

/**
 * Uploads a cover image via the existing central storage endpoint
 * POST /api/v1/storage/upload (multipart field `file`, `isPublic=true`).
 * Returns the stored image URL (data.url from the storage envelope).
 */
export async function storageUpload(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('isPublic', 'true');

  const res = await coreFetch('/storage/upload', { method: 'POST', body: formData });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const message =
      (typeof data?.error === 'string' && data.error) ||
      (typeof data?.message === 'string' && data.message) ||
      `Upload failed (${res.status})`;
    throw new Error(message);
  }
  const url =
    (typeof data?.url === 'string' && data.url) ||
    (typeof data?.proxyUrl === 'string' && data.proxyUrl) ||
    (typeof data?.proxy_url === 'string' && data.proxy_url) ||
    (data?.id ? `/api/v1/storage/public/${String(data.id)}` : null);
  if (!url) throw new Error('Upload response did not include an image URL.');
  return url;
}

// ---------------------------------------------------------------------------
// Public engagement: views / likes / bookmarks / follows / comments /
// newsletter. Additive helpers over vartalekhFetch (which unwraps the
// gateway envelope and attaches the Bearer token when signed in). Each
// returns the raw Response so callers can branch on status — notably 401,
// which the UI turns into a /login redirect. Bodies are the vartalekh
// module's plain JSON payloads.
// ---------------------------------------------------------------------------

export interface VartalekhPostComment {
  id: string;
  author_id?: string | null;
  author_name?: string | null;
  author_handle?: string | null;
  body: string;
  parent_id?: string | null;
  created_at?: string | null;
  status?: string | null;
  [key: string]: unknown;
}

/** POST /posts/:id/view — public, fire-and-forget (dedupe is server-side). */
export function recordPostView(postId: string | number): Promise<Response> {
  return vartalekhFetch(`/posts/${encodeURIComponent(String(postId))}/view`, { method: 'POST' });
}

/** POST /posts/:id/reactions {kind:"like"} — auth; toggles the viewer's like. */
export function togglePostLike(postId: string | number): Promise<Response> {
  return vartalekhFetch(`/posts/${encodeURIComponent(String(postId))}/reactions`, {
    method: 'POST',
    body: JSON.stringify({ kind: 'like' }),
  });
}

/** POST (bookmark) / DELETE (remove bookmark) /posts/:id/bookmark — auth. */
export function setPostBookmark(postId: string | number, bookmarked: boolean): Promise<Response> {
  return vartalekhFetch(`/posts/${encodeURIComponent(String(postId))}/bookmark`, {
    method: bookmarked ? 'POST' : 'DELETE',
  });
}

/** GET /authors/:id — public; gains follower_count / following_by_me when signed in. */
export function getAuthorDetail(authorId: string | number): Promise<Response> {
  return vartalekhFetch(`/authors/${encodeURIComponent(String(authorId))}`);
}

/** POST (follow) / DELETE (unfollow) /authors/:id/follow — auth. */
export function setAuthorFollow(authorId: string | number, follow: boolean): Promise<Response> {
  return vartalekhFetch(`/authors/${encodeURIComponent(String(authorId))}/follow`, {
    method: follow ? 'POST' : 'DELETE',
  });
}

/** GET /posts/:id/comments?page=&limit= — public flat list of approved comments. */
export function getPostComments(
  postId: string | number,
  page = 1,
  limit = 50
): Promise<Response> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return vartalekhFetch(`/posts/${encodeURIComponent(String(postId))}/comments?${params.toString()}`);
}

/** POST /posts/:id/comments {body, parent_id?} — auth; reply by passing parent_id. */
export function createPostComment(
  postId: string | number,
  body: string,
  parentId?: string | null
): Promise<Response> {
  const payload: Record<string, unknown> = { body };
  if (parentId) payload.parent_id = parentId;
  return vartalekhFetch(`/posts/${encodeURIComponent(String(postId))}/comments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** DELETE /comments/:id — auth (own comment, post author, or superadmin). */
export function deletePostComment(commentId: string | number): Promise<Response> {
  return vartalekhFetch(`/comments/${encodeURIComponent(String(commentId))}`, {
    method: 'DELETE',
  });
}

/**
 * POST /newsletter/signup — public {email, source?, website?}. `website` is
 * a honeypot field: humans never see/fill it, bots do.
 */
export function newsletterSignup(email: string, source?: string, website?: string): Promise<Response> {
  const payload: Record<string, unknown> = { email };
  if (source) payload.source = source;
  if (website !== undefined) payload.website = website;
  return vartalekhFetch('/newsletter/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
