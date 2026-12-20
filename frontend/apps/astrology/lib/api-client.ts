// Astrology NASA — API client with Universal SSO cookie & token synchronization.

import type { ApiEnvelope } from './types';

export function getAstroApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    // In browser: use relative /api/v1/astrology for Next.js rewrite (100% same-origin, zero CORS)
    return process.env.NEXT_PUBLIC_ASTROLOGY_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1/astrology';
  }
  const serverOrigin =
    process.env.NASVEN_API_ORIGIN ||
    process.env.INTERNAL_BACKEND_URL ||
    'http://127.0.0.1:3000';
  return `${serverOrigin.replace(/\/+$/, '')}/api/v1/astrology`;
}

export function getCoreApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_CORE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';
  }
  const serverOrigin =
    process.env.NASVEN_API_ORIGIN ||
    process.env.INTERNAL_BACKEND_URL ||
    'http://127.0.0.1:3000';
  return `${serverOrigin.replace(/\/+$/, '')}/api/v1`;
}

/**
 * Anonymous public namespace. Logged-out visitors are routed here instead of
 * the metered product so the real /api/v1/astrology API always requires a
 * credential. The server enforces 50 calculations / 24h / IP.
 */
export function getPublicAstroApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_ASTROLOGY_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1/public/astrology';
  }
  const serverOrigin =
    process.env.NASVEN_API_ORIGIN ||
    process.env.INTERNAL_BACKEND_URL ||
    'http://127.0.0.1:3000';
  return `${serverOrigin.replace(/\/+$/, '')}/api/v1/public/astrology`;
}

export const ASTRO_API_BASE_URL = typeof window !== 'undefined' ? '/api/v1/astrology' : 'http://127.0.0.1:3000/api/v1/astrology';
export const CORE_API_BASE_URL = typeof window !== 'undefined' ? '/api/v1' : 'http://127.0.0.1:3000/api/v1';

// Storage can throw instead of returning null (Safari private mode, some
// in-app webviews with site data blocked). An exception inside getAccessToken
// used to crash hydration and leave every button on the page dead, so all
// storage access goes through these guards.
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

// Storage keys scoped to @nasven/astrology's own OIDC tokens
const NASVEN_ACCESS_TOKEN_KEY = 'nasven_access_token';
const NASVEN_REFRESH_TOKEN_KEY = 'nasven_refresh_token';
const ASTRO_ACCESS_TOKEN_KEY = 'astrology_nasa_access_token';
const ASTRO_REFRESH_TOKEN_KEY = 'astrology_nasa_refresh_token';
const ASTRO_ID_TOKEN_KEY = 'astrology_nasa_id_token';
const USER_KEY = 'astrology_nasa_user';
const API_KEY_KEY = 'astrology_nasa_api_key';
const DEVICE_ID_KEY = 'nasven_device_id';
const OIDC_CLIENT_ID = process.env.NEXT_PUBLIC_OIDC_CLIENT_ID || 'nasven_astrology_web';

/**
 * Stable per-browser device id for the "logged-in devices" screen. It is not a
 * credential: the server only uses it to group sessions and to replace the
 * previous session when this browser signs in again.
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

export function getCookie(name: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[2]) : null;
  } catch {
    return null;
  }
}

function clearLegacyCookie(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const base = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
    document.cookie = base;
    const host = window.location.hostname.toLowerCase();
    if (host === 'nasven.com' || host.endsWith('.nasven.com')) {
      document.cookie = `${base}; Domain=.nasven.com; Secure`;
    } else if (host === 'navasanganakah.com' || host.endsWith('.navasanganakah.com')) {
      document.cookie = `${base}; Domain=.navasanganakah.com; Secure`;
    }
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Auth state storage (Pure OpenID Connect tokens)
// ---------------------------------------------------------------------------
// Bumped whenever the signed-in identity changes underneath an in-flight
// refresh (sign-out clear, fresh OIDC sign-in). refreshAuthSession captures
// the generation at start and refuses to apply its result (store or clear)
// if the generation moved — the old stored-token equality guard's job.
// `noCookieLatched` remembers "the server told us there is no refresh
// cookie and no legacy token" so guest re-checks do not hammer /auth/refresh
// (and never loop through AUTH_EVENT clears).
// NOTE: module state is per-tab (each tab has its own JS context). Cross-tab
// coordination relies on the backend's 60s previous-hash grace during
// rotation; SSR never reaches these paths (all callers are window-guarded
// client code).
let authGeneration = 0;
let noCookieLatched = false;
// Access token lives in memory only (P2): never persisted, so script/storage
// theft cannot read it. On reload it is re-minted from the HttpOnly refresh
// cookie by AuthProvider's bootstrap (refreshAuthSession). Pre-migration
// localStorage copies under either key are purged on set/clear.
let memoryAccessToken: string | null = null;

export function bumpAuthGeneration(): void {
  authGeneration += 1;
}

export const getAccessToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return memoryAccessToken;
};

export const setAccessToken = (token: string | null): void => {
  if (typeof window === 'undefined') return;
  memoryAccessToken = token;
  // Purge any pre-migration persisted copy either way. Deliberately no
  // clearLegacyCookie('nasven_access_token'): JS expiry writes would
  // delete the live HttpOnly SSO cookie (same name/domain/path). The
  // server expires it on logout.
  lsRemove(ASTRO_ACCESS_TOKEN_KEY);
  lsRemove(NASVEN_ACCESS_TOKEN_KEY);
  if (token) {
    // A fresh credential supersedes any earlier no-cookie latch.
    noCookieLatched = false;
  }
};

// Legacy only: refresh tokens are no longer persisted (HttpOnly cookie, P2).
// The keys are still removed on sign-out and after a successful cookie
// refresh / legacy exchange / OIDC sign-in so pre-migration copies do not
// linger. No document.cookie expiry here: the server-set HttpOnly cookie
// shares the name/domain/path, and a JS expiry write would delete the live
// rotated credential (the server overwrites it on login/refresh and expires
// it itself on logout).
export const getLegacyRefreshToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return lsGet(ASTRO_REFRESH_TOKEN_KEY) || lsGet(NASVEN_REFRESH_TOKEN_KEY);
};

export const clearLegacyRefreshToken = (): void => {
  if (typeof window === 'undefined') return;
  lsRemove(ASTRO_REFRESH_TOKEN_KEY);
  lsRemove(NASVEN_REFRESH_TOKEN_KEY);
};

export const getIdToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return lsGet(ASTRO_ID_TOKEN_KEY);
};

export const setIdToken = (token: string | null): void => {
  if (typeof window === 'undefined') return;
  if (token) lsSet(ASTRO_ID_TOKEN_KEY, token);
  else lsRemove(ASTRO_ID_TOKEN_KEY);
};

// Plaintext API keys are never persisted in localStorage/cookies (CodeQL / migration 0064).
let inMemoryApiKey: string | null = null;

export const getApiKey = (): string | null => {
  if (typeof window === 'undefined') return null;
  if (inMemoryApiKey) return inMemoryApiKey;
  lsRemove(API_KEY_KEY);
  clearLegacyCookie(API_KEY_KEY);
  return null;
};

export const setApiKey = (key: string | null) => {
  inMemoryApiKey = key;
  if (typeof window === 'undefined') return;
  lsRemove(API_KEY_KEY);
  clearLegacyCookie(API_KEY_KEY);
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

/**
 * Fired on this tab whenever auth storage changes. `storage` only fires in
 * other tabs, so without this the UI kept showing a signed-in user after a
 * failed refresh or a local logout.
 */
export const AUTH_EVENT = 'nasven_auth_event';

function announceAuthChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export const clearAuthStateSilent = () => {
  // Invalidate any in-flight refresh: its result belongs to the identity
  // that is ending now.
  authGeneration += 1;
  setAccessToken(null);
  clearLegacyRefreshToken();
  setIdToken(null);
  if (typeof window !== 'undefined') lsRemove('nasven_id_token');
  setApiKey(null);
  setStoredUser(null);
};

export const clearAuthState = () => {
  // Only announce when something was actually present: refreshAuthSession
  // clears state on definitive rejection and AuthProvider re-checks on every
  // AUTH_EVENT — emitting unconditionally there would loop forever
  // (refresh -> 401 -> clear -> event -> refreshUser -> refresh -> ...).
  const hadState =
    getAccessToken() !== null ||
    getLegacyRefreshToken() !== null ||
    lsGet(ASTRO_ID_TOKEN_KEY) !== null ||
    (typeof window !== 'undefined' ? lsGet('nasven_id_token') : null) !== null ||
    getStoredUser() !== null ||
    inMemoryApiKey !== null;
  clearAuthStateSilent();
  if (hadState) announceAuthChange();
};

// ---------------------------------------------------------------------------
// Central session-expiry signal
//
// Every app must react to a dead session the same way: never show the raw
// backend sentence ("Unauthorized: invalid or expired JWT token"), clear the
// stale credential and send the person to the login screen. The API client
// raises this event once; the layout owns the redirect.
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
 * Login, registration and password recovery live on the account app
 * (account.nasven.com) — this app only consumes the SSO session. These
 * helpers build account-app URLs with a safe return path. The account app
 * re-validates `return_to` against its own host allowlist (https + nasven
 * domains), so a tampered value degrades to its signed-in screen, never an
 * open redirect. (Local dev note: its https-only rule means an http
 * localhost return_to is ignored there — production is unaffected.)
 */
function safeNextPath(next?: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\') || /[\u0000-\u001F\u007F]/.test(next)) return null;
  // Never bounce back to an auth redirect screen (loop).
  if (
    next === '/login' || next.startsWith('/login?') || next.startsWith('/login/') ||
    next === '/register' || next.startsWith('/register?') || next.startsWith('/register/') ||
    next === '/forgot-password' || next.startsWith('/forgot-password?') || next.startsWith('/forgot-password/')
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

/** Builds the local OIDC login handoff URL with a safe same-origin return path. */
export function buildLoginUrl(returnTo?: string, reason?: string): string {
  const params = new URLSearchParams();
  const next = safeNextPath(returnTo);
  if (next) params.set('next', next);
  if (reason) params.set('reason', reason);
  const query = params.toString();
  return `/login${query ? `?${query}` : ''}`;
}

// ---------------------------------------------------------------------------
// Request wrapper
// ---------------------------------------------------------------------------
export type AuthMode = 'auto' | 'api-key' | 'bearer' | 'public' | 'anonymous' | 'optional';

/**
 * Bounded fetch. Without a deadline a stalled connection leaves protected
 * screens on their loading state forever (`isAuthReady` never flips), which
 * reads as a broken UI rather than a network problem. The abort surfaces as
 * the usual friendly NETWORK_ERROR envelope.
 */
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

/** Codes that mean "the credential is gone", never "the calculation failed". */
const AUTH_ERROR_CODES = new Set([
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',
  'MISSING_CREDENTIALS',
  'UNAUTHORIZED',
  'SESSION_EXPIRED',
  'SESSION_ABSOLUTE_EXPIRED',
  'SESSION_INACTIVE',
  'SESSION_INACTIVE_EXPIRED',
  'SESSION_REVOKED',
  'SESSION_REQUIRED',
  'INVALID_API_KEY',
  'API_KEY_REVOKED',
]);

const SESSION_EXPIRED_MESSAGE =
  'आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।';

/** Shown when the gateway could not confirm the session — the login is intact. */
const SESSION_UNVERIFIED_MESSAGE =
  'सर्वर से पुष्टि नहीं हो पाई। आपका लॉगिन सुरक्षित है — कृपया पुनः प्रयास करें।';

async function astroFetch(
  path: string,
  options: RequestInit = {},
  authMode: AuthMode = 'auto',
  stripCredential = false
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  const deviceId = getDeviceId();
  if (deviceId) {
    headers['X-Device-Id'] = deviceId;
    headers['X-Client-Platform'] = 'web';
  }

  // `anonymous` is the public calculation namespace (no credential, 50/day/IP).
  // `public` keeps the product base for genuinely public product routes such as
  // `/plans`; it must not silently send a stale token.
  let usePublic = authMode === 'anonymous';

  if (authMode === 'api-key') {
    const key = getApiKey();
    if (key) {
      headers['x-api-key'] = key;
      headers['x-nasven-source'] = 'api';
    }
  } else if (authMode === 'bearer') {
    const token = getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-nasven-source'] = 'dashboard';
    }
  } else if (authMode === 'auto') {
    const token = getAccessToken();
    const key = getApiKey();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-nasven-source'] = 'dashboard';
    } else if (key) {
      headers['x-api-key'] = key;
      headers['x-nasven-source'] = 'api';
    } else {
      // No credential → anonymous public namespace, never the metered product.
      usePublic = true;
    }
  } else if (authMode === 'optional' && !stripCredential) {
    // Product base with the bearer attached only when one exists. Used by the
    // guest-capable consultation endpoints (create / track / checkout), whose
    // handlers live on the product router and optionally link the booking to
    // the signed-in user — the public namespace does not mirror them, so
    // routing guests there 404s the whole booking flow.
    const token = getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-nasven-source'] = 'dashboard';
    }
  }

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const baseUrl = usePublic ? getPublicAstroApiBaseUrl() : getAstroApiBaseUrl();
  const url = `${baseUrl}${cleanPath}`;
  return fetchWithTimeout(url, { ...options, headers });
}

let refreshPromise: Promise<string | null> | null = null;

/**
 * True only when the refresh endpoint explicitly rejected the refresh token.
 *
 * A failed refresh is not automatically a dead session: the gateway can be
 * unreachable, return a 502/524, answer with an HTML error page, or time out.
 * The old code wiped the stored credential on all of those, so a single blip
 * during a page load logged the person out and the guarded page immediately
 * bounced them to /login — the "login works, then the login page opens again"
 * loop. Callers may only discard the session when this is true.
 */
let refreshWasRejected = false;

export function wasRefreshRejected(): boolean {
  return refreshWasRejected;
}

/** True when the last refresh found no credential at all (latched no-cookie). */
export function wasNoCookieLatched(): boolean {
  return noCookieLatched;
}

/**
 * One-time bridge for sessions minted before SSO cookies were attached to
 * OAuth token responses (#591): exchange the legacy stored refresh token
 * once via the OAuth grant (the response now sets the HttpOnly cookie),
 * then purge it. Returns the new access token, or null (with
 * refreshWasRejected set only on definitive rejection).
 */
async function exchangeLegacyRefreshToken(
  legacy: string,
  generationAtStart: number
): Promise<string | null> {
  try {
    const deviceId = getDeviceId();
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/oauth/token`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(deviceId ? { 'X-Device-Id': deviceId, 'X-Client-Platform': 'web' } : {}),
      },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        client_id: OIDC_CLIENT_ID,
        refresh_token: legacy,
      }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.access_token) {
      if (generationAtStart !== authGeneration) return getAccessToken();
      const newAccessToken = String(json.access_token);
      setAccessToken(newAccessToken);
      clearLegacyRefreshToken();
      if (json.id_token) setIdToken(String(json.id_token));
      return newAccessToken;
    }
    const code =
      typeof json?.error === 'string'
        ? json.error
        : typeof json?.error?.code === 'string'
          ? json.error.code
          : undefined;
    // OAuth error codes only: a bare 400 without an auth code (gateway
    // validation blip) must not sign the user out — the legacy token stays
    // for the next attempt.
    const definitive =
      res.status === 401 ||
      res.status === 403 ||
      code === 'invalid_grant' ||
      (code ? AUTH_ERROR_CODES.has(code) : false);
    if (!definitive) return null;
    refreshWasRejected = true;
    if (generationAtStart === authGeneration) clearAuthState();
    return null;
  } catch {
    return null;
  }
}

export async function refreshAuthSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  // Latched no-cookie outcome: do not re-hit the endpoint (guest re-checks,
  // AUTH_EVENT re-entries) until a sign-in supplies a credential again. A
  // legacy token appearing (other tab on an older build) un-latches.
  if (noCookieLatched && !getLegacyRefreshToken()) {
    refreshWasRejected = false;
    return null;
  }

  refreshPromise = (async () => {
    refreshWasRejected = false;
    const generationAtStart = authGeneration;
    const accessBefore = getAccessToken();
    try {
      const deviceId = getDeviceId();
      // Cookie-based refresh: the HttpOnly refresh cookie rides along
      // (credentials: 'include') and the server rotates it. No refresh token
      // is read from web storage for this call any more (P2).
      const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(deviceId ? { 'X-Device-Id': deviceId, 'X-Client-Platform': 'web' } : {}),
        },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => null);
      const code =
        typeof json?.error?.code === 'string'
          ? json.error.code
          : typeof json?.error === 'string'
            ? json.error
            : undefined;
      if (res.ok && json?.success && json.data?.accessToken) {
        // A sign-out or fresh sign-in happened mid-flight: this result
        // belongs to the previous identity — never write it back. Returning
        // the current token (null right after a sign-out clear, the fresh
        // login's token after a sign-in) lets callers proceed correctly.
        if (generationAtStart !== authGeneration) return getAccessToken();
        const newAccessToken = String(json.data.accessToken);
        setAccessToken(newAccessToken);
        // Cookie refresh succeeded: drop any legacy stored refresh token.
        clearLegacyRefreshToken();
        return newAccessToken;
      }

      // No cookie presented at all: the gateway answers 400 INVALID_INPUT.
      if (res.status === 400 && code === 'INVALID_INPUT') {
        const legacy = getLegacyRefreshToken();
        if (legacy && generationAtStart === authGeneration) {
          return exchangeLegacyRefreshToken(legacy, generationAtStart);
        }
        if (accessBefore !== null) {
          // We held a credential yet presented no cookie: for this session
          // that is a definitive end (bearer callers clear + notify).
          refreshWasRejected = true;
          if (generationAtStart === authGeneration) clearAuthState();
          return null;
        }
        // Guest / no-cookie exploratory call: latch so re-checks emit no
        // further requests, clears, or events for this page session.
        noCookieLatched = true;
        return null;
      }

      const definitive =
        res.status === 400 ||
        res.status === 401 ||
        res.status === 403 ||
        (code ? AUTH_ERROR_CODES.has(code) : false);
      if (!definitive) {
        // 5xx / HTML body / unexpected status: the gateway is unwell, not the
        // session. Keep the credential for the next attempt.
        return null;
      }
      refreshWasRejected = true;
      if (accessBefore === null && !getLegacyRefreshToken()) {
        // Guest with no credential at all: latch like the no-cookie 400 case
        // so visitor page loads stop hammering /auth/refresh (403 noise) and
        // never get signed-out events they do not have a session for.
        noCookieLatched = true;
        return null;
      }
      // The user may have signed in while this refresh was in flight. Only
      // wipe state that still belongs to the identity we tried.
      if (generationAtStart === authGeneration) clearAuthState();
      return null;
    } catch {
      // Network error or timeout — nothing was decided, keep the session.
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function astroCall<T>(
  path: string,
  options: RequestInit = {},
  authMode: AuthMode = 'auto'
): Promise<ApiEnvelope<T>> {
  try {
    const credentialBefore = getAccessToken();
    const hadCredential = Boolean(credentialBefore || getApiKey());
    let res = await astroFetch(path, options, authMode);
    let data = await res.json().catch(() => null);

    // Step-up gate (401 REAUTH_REQUIRED): the session is valid but stale.
    // Pass the envelope through untouched — no refresh retry, no logout —
    // so the caller can prompt for re-authentication and retry once.
    if (res.status === 401 && data?.error?.code === 'REAUTH_REQUIRED') {
      return {
        success: false,
        error: { code: 'REAUTH_REQUIRED', message: data.error.message || SESSION_EXPIRED_MESSAGE },
      };
    }

    if (res.status === 401 && authMode === 'api-key') {
      const code = data?.error?.code as string | undefined;
      if (code === 'INVALID_API_KEY' || code === 'API_KEY_REVOKED') setApiKey(null);
      return {
        success: false,
        error: {
          code: code || 'INVALID_API_KEY',
          message: 'API Key अमान्य या निष्क्रिय है। कृपया नई कुंजी दर्ज करें।',
        },
      };
    }

    if (res.status === 401 && (authMode === 'auto' || authMode === 'bearer' || authMode === 'optional')) {
      const code = data?.error?.code as string | undefined;
      const refreshed = await refreshAuthSession();

      const currentToken = getAccessToken();
      const sameOrCleared = currentToken === null || currentToken === credentialBefore;
      if (refreshed) {
        res = await astroFetch(path, options, authMode);
        data = await res.json().catch(() => null);
      } else if (authMode === 'auto') {
        // A stale token or key must not break a tool that works anonymously.
        // Drop it and continue in the public namespace (50/day/IP) instead of
        // showing the backend's "invalid or expired JWT" sentence.
        if (code === 'INVALID_API_KEY' || code === 'API_KEY_REVOKED') setApiKey(null);
        res = await astroFetch(path, options, 'anonymous');
        data = await res.json().catch(() => null);
      } else if (authMode === 'optional' && hadCredential && sameOrCleared) {
        // A dead or unverifiable credential must not dead-end the booking; the
        // handler treats the retried request as a guest booking.
        if (wasRefreshRejected()) clearAuthState();
        res = await astroFetch(path, options, 'optional', true);
        data = await res.json().catch(() => null);
      } else if (hadCredential && sameOrCleared) {
        if (wasRefreshRejected()) {
          // The refresh endpoint explicitly rejected the refresh token.
          clearAuthState();
          notifySessionExpired();
        } else {
          // We could not reach the refresh endpoint. The session is unverified,
          // not dead — say so instead of signing the person out.
          return {
            success: false,
            error: { code: 'NETWORK_ERROR', message: SESSION_UNVERIFIED_MESSAGE },
          };
        }
      }
    }

    if (!res.ok) {
      const code = data?.error?.code as string | undefined;

      // Auth failures never leak the raw backend message. Protected calls also
      // raise the central session-expired event so the layout can redirect.
      if (res.status === 401 || (code && AUTH_ERROR_CODES.has(code))) {
        // Bearer calls that still fail after a refresh attempt (e.g. the
        // session was revoked between refresh and retry) must raise the same
        // session-expired event as the definitive-reject path above, or a
        // protected page shows an error card instead of redirecting to login.
        if (res.status === 401 && authMode === 'bearer' && hadCredential) {
          clearAuthState();
          notifySessionExpired();
        }
        return {
          success: false,
          error: { code: 'AUTH_REQUIRED', message: SESSION_EXPIRED_MESSAGE },
        };
      }

      // Permission failures arrive in English ("Access denied: Master System
      // Superadmin privileges required."). A Hindi screen must not print that
      // verbatim; the caller only needs to know it is not allowed.
      if (res.status === 403) {
        return {
          success: false,
          error: {
            code: code || 'FORBIDDEN',
            message:
              code === 'VERIFICATION_REQUIRED' && data?.error?.message
                ? data.error.message
                : 'इस कार्य के लिए आपके खाते को अनुमति नहीं है।',
          },
        };
      }

      let msg =
        data?.error?.message ||
        data?.message ||
        `HTTP Error ${res.status}: ${res.statusText}`;

      if (code === 'QUOTA_EXCEEDED' || res.status === 402) {
        msg = data?.error?.message || 'आपकी मासिक गणना सीमा समाप्त हो गई है। कृपया प्लान अपग्रेड करें।';
      } else if (code === 'GUEST_LIMIT_REACHED' || res.status === 429) {
        msg = data?.error?.message || 'निःशुल्क अतिथि गणना सीमा समाप्त हो गई है। कृपया लॉगिन करें।';
      }

      return {
        success: false,
        error: { code: code || 'REQUEST_FAILED', message: msg },
      };
    }

    if (data && typeof data === 'object' && 'success' in data) {
      return data as ApiEnvelope<T>;
    }

    return { success: true, data: data as T };
  } catch (err: any) {
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: err?.message
          ? `नेटवर्क त्रुटि: ${err.message}`
          : 'नेटवर्क त्रुटि — API से सम्पर्क नहीं हो सका। कृपया पुनः प्रयास करें।',
      },
    };
  }
}

/**
 * Calls the unauthenticated, cached public API namespace (`/api/v1/public`).
 * No token, no API key, no quota — safe for SSR, crawlers and logged-out users.
 */
export async function publicCall<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiEnvelope<T>> {
  try {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const res = await fetchWithTimeout(`${getCoreApiBaseUrl()}${cleanPath}`, {
      ...options,
      headers: { Accept: 'application/json', ...(options.headers as Record<string, string>) },
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        error: {
          code: data?.error?.code || 'REQUEST_FAILED',
          message: data?.error?.message || `HTTP Error ${res.status}: ${res.statusText}`,
        },
      };
    }
    if (data && typeof data === 'object' && 'success' in data) {
      return data as ApiEnvelope<T>;
    }
    return { success: true, data: data as T };
  } catch (err: any) {
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: err?.message
          ? `नेटवर्क त्रुटि: ${err.message}`
          : 'नेटवर्क त्रुटि — सार्वजनिक पंचांग से सम्पर्क नहीं हो सका।',
      },
    };
  }
}

/** Raw fetch for non-JSON responses (SVG chart). */
export async function astroFetchRaw(
  path: string,
  options: RequestInit = {},
  authMode: AuthMode = 'auto'
): Promise<Response> {
  const credentialBefore = getAccessToken();
  const hadCredential = Boolean(credentialBefore || getApiKey());
  let res = await astroFetch(path, options, authMode);
  if (res.status === 401 && (authMode === 'auto' || authMode === 'bearer' || authMode === 'optional')) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      res = await astroFetch(path, options, authMode);
      if (res.status === 401 && authMode === 'bearer' && hadCredential) {
        clearAuthState();
        notifySessionExpired();
      }
    } else if (authMode === 'auto') {
      res = await astroFetch(path, options, 'anonymous');
    } else if (
      hadCredential &&
      (getAccessToken() === null || getAccessToken() === credentialBefore) &&
      wasRefreshRejected()
    ) {
      // Only a definitive refresh rejection ends the session (see
      // refreshAuthSession); a gateway blip must not sign anyone out.
      clearAuthState();
      notifySessionExpired();
    }
  }
  return res;
}
