'use client';

// OpenID Connect (OIDC) Authorization Code + PKCE client for @nasven/vartalekh.
// Uses WebCrypto (zero external dependencies) so every sign-in goes through
// /api/v1/oauth/authorize -> account.nasven.com -> /auth/callback -> /oauth/token.
// Copied and adapted from frontend/apps/astrology/lib/oidc.ts.

import {
  clearAuthState,
  clearLegacyRefreshToken,
  bumpAuthGeneration,
  getAccountOrigin,
  getDeviceId,
  setAccessToken,
  setIdToken,
} from './api-client';

export const OIDC_CLIENT_ID =
  process.env.NEXT_PUBLIC_OIDC_CLIENT_ID || 'nasven_vartalekh_web';

const TX_KEY = 'nasven_oidc_tx';

interface OidcTx {
  verifier: string;
  state: string;
  nonce: string;
  next: string;
  redirectUri: string;
  createdAt?: number;
}

export function getOidcApiOrigin(): string {
  const override = process.env.NEXT_PUBLIC_OIDC_API_ORIGIN?.replace(/\/+$/, '');
  if (override) return override;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost') return 'http://localhost:3000';
    if (host === '127.0.0.1') return 'http://127.0.0.1:3000';
  }
  return 'https://api.nasven.com';
}

function base64Url(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomUrlSafe(byteCount = 32): string {
  const arr = new Uint8Array(byteCount);
  crypto.getRandomValues(arr);
  return base64Url(arr);
}

async function sha256Challenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64Url(new Uint8Array(digest));
}

function safeNext(raw?: string | null, fallback = '/dashboard/overview'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return fallback;
  if (
    raw.startsWith('/login') ||
    raw.startsWith('/register') ||
    raw.startsWith('/forgot-password') ||
    raw.startsWith('/auth/callback')
  ) {
    return fallback;
  }
  return raw;
}

const TX_BACKUP_KEY = TX_KEY + '_backup';
const TX_TTL_MS = 10 * 60_000;

function parseStoredTx(raw: string | null): OidcTx | null {
  if (!raw) return null;
  try {
    const tx = JSON.parse(raw) as OidcTx;
    return tx && typeof tx.verifier === 'string' && typeof tx.state === 'string' && typeof tx.nonce === 'string' && typeof tx.redirectUri === 'string' ? tx : null;
  } catch { return null; }
}

/** Session first (per-tab), then the localStorage backup (survives tab/context switches). */
function readStoredTx(): OidcTx | null {
  try { const tx = parseStoredTx(sessionStorage.getItem(TX_KEY)); if (tx) return tx; } catch { /* restricted */ }
  try { return parseStoredTx(localStorage.getItem(TX_BACKUP_KEY)); } catch { return null; }
}

function storeTx(tx: OidcTx): void {
  const raw = JSON.stringify(tx);
  try { sessionStorage.setItem(TX_KEY, raw); } catch { /* restricted */ }
  try { localStorage.setItem(TX_BACKUP_KEY, raw); } catch { /* restricted */ }
}

function clearStoredTx(): void {
  try { sessionStorage.removeItem(TX_KEY); } catch { /* ignore */ }
  try { localStorage.removeItem(TX_BACKUP_KEY); } catch { /* ignore */ }
}

function isReusableTx(tx: OidcTx | null, next: string, redirectUri: string): tx is OidcTx {
  return !!tx && tx.next === next && tx.redirectUri === redirectUri && (!tx.createdAt || Date.now() - tx.createdAt < TX_TTL_MS);
}

export async function buildOidcEntryUrl(opts: {
  path: '/login' | '/register' | '/forgot-password';
  next?: string | null;
  defaultNext?: string;
}): Promise<string> {
  if (opts.path === '/forgot-password') {
    return `${getAccountOrigin()}/forgot-password`;
  }

  const redirectUri = `${window.location.origin}/auth/callback`;
  const next = safeNext(opts.next, opts.defaultNext || '/dashboard/overview');
  // Reuse a fresh in-flight transaction instead of overwriting it: double
  // clicks / second tabs previously invalidated the first attempt's callback.
  const existing = readStoredTx();
  const tx: OidcTx = isReusableTx(existing, next, redirectUri)
    ? existing
    : { verifier: randomUrlSafe(32), state: randomUrlSafe(24), nonce: randomUrlSafe(24), next, redirectUri, createdAt: Date.now() };
  if (tx !== existing) storeTx(tx);
  const challenge = await sha256Challenge(tx.verifier);
  const { state, nonce } = tx;

  const authorizeUrl = new URL(`${getOidcApiOrigin()}/api/v1/oauth/authorize`);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('client_id', OIDC_CLIENT_ID);
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('scope', 'openid profile email');
  authorizeUrl.searchParams.set('state', state);
  authorizeUrl.searchParams.set('nonce', nonce);
  authorizeUrl.searchParams.set('code_challenge', challenge);
  authorizeUrl.searchParams.set('code_challenge_method', 'S256');

  if (opts.path === '/register') {
    const regUrl = new URL(`${getAccountOrigin()}/register`);
    regUrl.searchParams.set('return_to', authorizeUrl.toString());
    return regUrl.toString();
  }
  return authorizeUrl.toString();
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function completeOidcCallback(
  params: URLSearchParams
): Promise<{ ok: true; next: string } | { ok: false; message: string }> {
  const errCode = params.get('error');
  if (errCode) {
    return {
      ok: false,
      message: params.get('error_description') || `OpenID लॉगिन अस्वीकृत (${errCode})।`,
    };
  }

  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) {
    return { ok: false, message: 'OpenID कॉलबैक में code या state अनुपस्थित है।' };
  }

  const tx = readStoredTx();
  if (!tx || tx.state !== state) {
    clearStoredTx();
    return { ok: false, message: 'सुरक्षा राज्य (OIDC state) मेल नहीं खाया। कृपया पुनः लॉगिन करें।' };
  }

  try {
    const deviceId = getDeviceId();
    const res = await fetch(`${getOidcApiOrigin()}/api/v1/oauth/token`, {
      method: 'POST',
      // Required cross-origin: without it the browser drops the HttpOnly SSO
      // cookies this response now sets, and cookie refresh would never work.
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        // Tag the session created by this exchange with this browser's device.
        ...(deviceId ? { 'X-Device-Id': deviceId, 'X-Client-Platform': 'web' } : {}),
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        client_id: OIDC_CLIENT_ID,
        redirect_uri: tx.redirectUri,
        code_verifier: tx.verifier,
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.access_token || !body?.id_token) {
      return {
        ok: false,
        message: body?.error_description || 'OpenID टोकन प्राप्त नहीं हो सका।',
      };
    }

    const claims = decodeJwtPayload(String(body.id_token));
    const now = Math.floor(Date.now() / 1000);
    if (
      !claims ||
      claims.aud !== OIDC_CLIENT_ID ||
      claims.nonce !== tx.nonce ||
      typeof claims.exp !== 'number' ||
      claims.exp <= now
    ) {
      clearAuthState();
      return { ok: false, message: 'OpenID id_token सत्यापन विफल रहा।' };
    }

    setAccessToken(String(body.access_token));
    bumpAuthGeneration();
    clearLegacyRefreshToken();
    setIdToken(String(body.id_token));

    clearStoredTx();

    return { ok: true, next: tx.next || '/dashboard/overview' };
  } catch {
    return { ok: false, message: 'OpenID टोकन एक्सचेंज के दौरान नेटवर्क त्रुटि हुई।' };
  }
}

export function buildOidcLogoutUrl(postLogoutPath = '/'): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = new URL(`${getOidcApiOrigin()}/api/v1/oauth/logout`);
  if (origin) {
    url.searchParams.set('post_logout_redirect_uri', `${origin}${postLogoutPath}`);
  }
  return url.toString();
}
