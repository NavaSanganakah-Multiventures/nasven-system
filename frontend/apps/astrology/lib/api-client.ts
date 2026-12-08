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

// Unified storage keys across NASVEN apps
const NASVEN_ACCESS_TOKEN_KEY = 'nasven_access_token';
const NASVEN_REFRESH_TOKEN_KEY = 'nasven_refresh_token';
const ASTRO_ACCESS_TOKEN_KEY = 'astrology_nasa_access_token';
const ASTRO_REFRESH_TOKEN_KEY = 'astrology_nasa_refresh_token';
const USER_KEY = 'astrology_nasa_user';
const API_KEY_KEY = 'astrology_nasa_api_key';

// ---------------------------------------------------------------------------
// Cross-Subdomain SSO Cookie Utilities (*.nasven.com, *.navasanganakah.com)
// ---------------------------------------------------------------------------
export function getCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const hostname = window.location.hostname;
  if (hostname.endsWith('.nasven.com') || hostname === 'nasven.com') return '.nasven.com';
  if (hostname.endsWith('.navasanganakah.com') || hostname === 'navasanganakah.com') return '.navasanganakah.com';
  return '';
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

export function setCookie(name: string, value: string, days = 30): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const secureStr = window.location.protocol === 'https:' ? '; Secure' : '';
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; expires=${expires}; SameSite=Lax${domainStr}${secureStr}`;
  } catch {
    /* cookies blocked by the browser */
  }
}

export function clearCookie(name: string): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  try {
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainStr}`;
  } catch {
    /* cookies blocked by the browser */
  }
}

// ---------------------------------------------------------------------------
// Auth state storage (Unified SSO)
// ---------------------------------------------------------------------------
export const getAccessToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  // The .nasven.com cookie is the cross-app source of truth. Another app may
  // have signed in or refreshed since this app last mirrored a token into
  // localStorage; reading localStorage first handed the API a stale token right
  // after a handoff and the app looked logged out. Prefer the cookie, and keep
  // the local mirror in sync for the cookie-less case (blocked storage/webview).
  const cookie = getCookie(NASVEN_ACCESS_TOKEN_KEY);
  if (cookie) {
    if (lsGet(NASVEN_ACCESS_TOKEN_KEY) !== cookie) lsSet(NASVEN_ACCESS_TOKEN_KEY, cookie);
    return cookie;
  }
  return lsGet(NASVEN_ACCESS_TOKEN_KEY) || lsGet(ASTRO_ACCESS_TOKEN_KEY);
};

export const setAccessToken = (token: string | null): void => {
  if (typeof window === 'undefined') return;
  if (token) {
    lsSet(NASVEN_ACCESS_TOKEN_KEY, token);
    lsSet(ASTRO_ACCESS_TOKEN_KEY, token);
    setCookie(NASVEN_ACCESS_TOKEN_KEY, token, 2 / 24); // JWT lives 2h; refresh cookie is the long-lived one
  } else {
    lsRemove(NASVEN_ACCESS_TOKEN_KEY);
    lsRemove(ASTRO_ACCESS_TOKEN_KEY);
    clearCookie(NASVEN_ACCESS_TOKEN_KEY);
  }
};

export const getRefreshToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  // Same rule as the access token: the SSO cookie is newer than the local
  // mirror after a login/refresh in another app, so it must win.
  const cookie = getCookie(NASVEN_REFRESH_TOKEN_KEY);
  if (cookie) {
    if (lsGet(NASVEN_REFRESH_TOKEN_KEY) !== cookie) lsSet(NASVEN_REFRESH_TOKEN_KEY, cookie);
    return cookie;
  }
  return lsGet(NASVEN_REFRESH_TOKEN_KEY) || lsGet(ASTRO_REFRESH_TOKEN_KEY);
};

export const setRefreshToken = (token: string | null): void => {
  if (typeof window === 'undefined') return;
  if (token) {
    lsSet(NASVEN_REFRESH_TOKEN_KEY, token);
    lsSet(ASTRO_REFRESH_TOKEN_KEY, token);
    setCookie(NASVEN_REFRESH_TOKEN_KEY, token);
  } else {
    lsRemove(NASVEN_REFRESH_TOKEN_KEY);
    lsRemove(ASTRO_REFRESH_TOKEN_KEY);
    clearCookie(NASVEN_REFRESH_TOKEN_KEY);
  }
};

/**
 * The API key lives in the .nasven.com cookie, not localStorage: the cookie
 * helpers are the sanctioned cross-app store for this credential (the same
 * ones the SSO tokens use). A legacy localStorage copy is promoted to the
 * cookie on first read and dropped, so existing dashboard sessions survive.
 */
export const getApiKey = (): string | null => {
  if (typeof window === 'undefined') return null;
  const fromCookie = getCookie(API_KEY_KEY);
  if (fromCookie) return fromCookie;
  const legacy = lsGet(API_KEY_KEY);
  if (legacy) {
    setCookie(API_KEY_KEY, legacy);
    lsRemove(API_KEY_KEY);
    return legacy;
  }
  return null;
};

export const setApiKey = (key: string | null) => {
  if (typeof window === 'undefined') return;
  lsRemove(API_KEY_KEY);
  if (key) setCookie(API_KEY_KEY, key);
  else clearCookie(API_KEY_KEY);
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

export const clearAuthState = () => {
  setAccessToken(null);
  setRefreshToken(null);
  setApiKey(null);
  setStoredUser(null);
  announceAuthChange();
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
  if (!next || !next.startsWith('/') || next.startsWith('//')) return null;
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

export function buildAccountAuthUrl(
  path: '/login' | '/register' | '/forgot-password',
  opts: { next?: string | null; reason?: string | null; defaultNext?: string } = {}
): string {
  const params = new URLSearchParams();
  if (path !== '/forgot-password' && typeof window !== 'undefined') {
    const next = safeNextPath(opts.next) || opts.defaultNext || null;
    if (next) params.set('return_to', `${window.location.origin}${next}`);
  }
  if (opts.reason) params.set('reason', opts.reason);
  const query = params.toString();
  return `${getAccountOrigin()}${path}${query ? `?${query}` : ''}`;
}

/** Builds the account-app login URL with a safe same-origin return path. */
export function buildLoginUrl(returnTo?: string, reason?: string): string {
  return buildAccountAuthUrl('/login', { next: returnTo, reason });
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

export async function refreshAuthSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    // Another tab may have signed in while this call was being prepared: if a
    // refresh token has appeared since, use it instead of wiping the fresh
    // login's storage. (refreshPromise is still null here, so recursing is safe.)
    if (getRefreshToken()) return refreshAuthSession();
    // Without a refresh token nothing can renew this access token, so a
    // rejected request really is the end of the session.
    refreshWasRejected = true;
    clearAuthState();
    return null;
  }

  refreshPromise = (async () => {
    refreshWasRejected = false;
    try {
      const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json?.data?.accessToken) {
        const newAccessToken = json.data.accessToken;
        setAccessToken(newAccessToken);
        if (json.data.refreshToken) {
          setRefreshToken(json.data.refreshToken);
        }
        return newAccessToken;
      }

      const code = json?.error?.code as string | undefined;
      const definitive =
        res.status === 401 || res.status === 403 || (code ? AUTH_ERROR_CODES.has(code) : false);
      if (!definitive) {
        // 5xx / HTML body / unexpected status: the gateway is unwell, not the
        // session. Keep the credential for the next attempt.
        return null;
      }
      refreshWasRejected = true;
      // The user may have signed in while this refresh was in flight. Only wipe
      // state that still belongs to the credential we tried: otherwise a failed
      // background refresh erases the session a fresh login just created.
      if (getRefreshToken() === refreshToken) clearAuthState();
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
      } else if (authMode === 'optional' && hadCredential && getAccessToken() === credentialBefore) {
        // A dead or unverifiable credential must not dead-end the booking; the
        // handler treats the retried request as a guest booking.
        if (wasRefreshRejected()) clearAuthState();
        res = await astroFetch(path, options, 'optional', true);
        data = await res.json().catch(() => null);
      } else if (hadCredential && getAccessToken() === credentialBefore) {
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
            message: 'इस कार्य के लिए आपके खाते को अनुमति नहीं है।',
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
    } else if (authMode === 'auto') {
      res = await astroFetch(path, options, 'anonymous');
    } else if (hadCredential && getAccessToken() === credentialBefore && wasRefreshRejected()) {
      // Only a definitive refresh rejection ends the session (see
      // refreshAuthSession); a gateway blip must not sign anyone out.
      clearAuthState();
      notifySessionExpired();
    }
  }
  return res;
}
