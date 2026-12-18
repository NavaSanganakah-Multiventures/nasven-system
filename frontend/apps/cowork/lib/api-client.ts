// NASVEN Cowork — session/credential client.
//
// Cowork consumes the central NASVEN SSO session: the access token lives in
// memory only, the refresh token rides an HttpOnly .nasven.com cookie, and a
// definitive refresh rejection is the only thing that signs anyone out. No
// product-specific calculation API lives here — workspace calls are built in
// the page from `getCoreApiBaseUrl()`.

export const CORE_API_BASE_URL =
  typeof window !== 'undefined' ? '/api/v1' : 'http://127.0.0.1:3000/api/v1';

export function getCoreApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const url = process.env.NEXT_PUBLIC_CORE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';
    // प्रोडक्शन में core API हमेशा HTTPS पर होनी चाहिए — लोकलहोस्ट डेवलपमेंट को छोड़कर।
    // यह गलती से HTTP URL पर API कुंजी और बीयरर टोकन प्लेनटेक्स्ट में जाने से रोकता है।
    if (
      url !== '/api/v1' &&
      !url.startsWith('http://localhost') &&
      !url.startsWith('http://127.') &&
      url.startsWith('http://')
    ) {
      throw new Error('NEXT_PUBLIC_CORE_API_BASE_URL प्रोडक्शन में HTTPS होनी चाहिए।');
    }
    return url;
  }
  const serverOrigin =
    process.env.NASVEN_API_ORIGIN ||
    process.env.INTERNAL_BACKEND_URL ||
    'http://127.0.0.1:3000';
  return `${serverOrigin.replace(/\/+$/, '')}/api/v1`;
}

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

// Current keys plus the pre-extraction keys that still have to be purged from
// browsers that used the old dashboard. The legacy strings are write-once
// cleanup targets, never read as credentials.
const USER_KEY = 'nasven_cowork_user';
const LEGACY_USER_KEY = 'astrology_nasa_user';
const LEGACY_API_KEY_KEY = 'astrology_nasa_api_key';
const LEGACY_ACCESS_TOKEN_KEY = 'astrology_nasa_access_token';
const LEGACY_ID_TOKEN_KEY = 'astrology_nasa_id_token';
const LEGACY_REFRESH_TOKEN_KEY = 'astrology_nasa_refresh_token';
const NASVEN_ACCESS_TOKEN_KEY = 'nasven_access_token';
const NASVEN_REFRESH_TOKEN_KEY = 'nasven_refresh_token';
const NASVEN_ID_TOKEN_KEY = 'nasven_id_token';
const DEVICE_ID_KEY = 'nasven_device_id';
const OIDC_CLIENT_ID = process.env.NEXT_PUBLIC_OIDC_CLIENT_ID || 'nasven_cowork_web';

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
// localStorage copies under any key are purged on set/clear.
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
  lsRemove(LEGACY_ACCESS_TOKEN_KEY);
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
  return lsGet(LEGACY_REFRESH_TOKEN_KEY) || lsGet(NASVEN_REFRESH_TOKEN_KEY);
};

export const clearLegacyRefreshToken = (): void => {
  if (typeof window === 'undefined') return;
  lsRemove(LEGACY_REFRESH_TOKEN_KEY);
  lsRemove(NASVEN_REFRESH_TOKEN_KEY);
};

export const setIdToken = (token: string | null): void => {
  if (typeof window === 'undefined') return;
  if (token) lsSet(LEGACY_ID_TOKEN_KEY, token);
  else {
    lsRemove(LEGACY_ID_TOKEN_KEY);
    lsRemove(NASVEN_ID_TOKEN_KEY);
  }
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
  else {
    lsRemove(USER_KEY);
    lsRemove(LEGACY_USER_KEY);
  }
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
  lsRemove(LEGACY_API_KEY_KEY);
  clearLegacyCookie(LEGACY_API_KEY_KEY);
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
    lsGet(LEGACY_ID_TOKEN_KEY) !== null ||
    lsGet(NASVEN_ID_TOKEN_KEY) !== null ||
    getStoredUser() !== null;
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
 * open redirect.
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

/**
 * Bounded fetch. Without a deadline a stalled connection leaves protected
 * screens on their loading state forever (`isAuthReady` never flips), which
 * reads as a broken UI rather than a network problem.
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

/** Codes that mean "the credential is gone", never "the request failed". */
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

let refreshPromise: Promise<string | null> | null = null;

/**
 * True only when the refresh endpoint explicitly rejected the refresh token.
 *
 * A failed refresh is not automatically a dead session: the gateway can be
 * unreachable, return a 502/524, answer with an HTML error page, or time out.
 * Callers may only discard the session when this is true.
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
