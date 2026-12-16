'use client';

// OpenID Connect (Authorization Code + PKCE) for NASVEN Consult.
// Every sign-in goes through /api/v1/oauth/authorize -> account.nasven.com
// -> /auth/callback -> /oauth/token. WebCrypto only, no dependencies.

import { bumpAuthGeneration, clearAuthState, clearLegacyRefreshToken, getDeviceId, setAccessToken, setIdToken } from './api-client';

export const OIDC_CLIENT_ID = process.env.NEXT_PUBLIC_OIDC_CLIENT_ID || 'nasven_consult_web';

const TX_KEY = 'consult_oidc_tx';

interface OidcTx {
  verifier: string;
  state: string;
  nonce: string;
  next: string;
  redirectUri: string;
}

function getOidcApiOrigin(): string {
  const override = process.env.NEXT_PUBLIC_OIDC_API_ORIGIN?.replace(/\/+$/, '');
  if (override) return override;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost') return 'http://localhost:3000';
    if (host === '127.0.0.1') return 'http://127.0.0.1:3000';
  }
  return 'https://api.nasven.com';
}

function getAccountOrigin(): string {
  const override = process.env.NEXT_PUBLIC_ACCOUNT_ORIGIN?.replace(/\/+$/, '');
  return override || 'https://account.nasven.com';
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

function safeNext(raw?: string | null, fallback = '/portal'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return fallback;
  if (raw.startsWith('/login') || raw.startsWith('/register') || raw.startsWith('/forgot-password') || raw.startsWith('/auth/callback')) {
    return fallback;
  }
  return raw;
}

export async function buildOidcEntryUrl(opts: {
  path: '/login' | '/register' | '/forgot-password';
  next?: string | null;
  defaultNext?: string;
}): Promise<string> {
  if (opts.path === '/forgot-password') {
    return `${getAccountOrigin()}/forgot-password`;
  }

  const verifier = randomUrlSafe(32);
  const state = randomUrlSafe(24);
  const nonce = randomUrlSafe(24);
  const challenge = await sha256Challenge(verifier);
  const redirectUri = `${window.location.origin}/auth/callback`;
  const next = safeNext(opts.next, opts.defaultNext || '/portal');

  const tx: OidcTx = { verifier, state, nonce, next, redirectUri };
  try {
    sessionStorage.setItem(TX_KEY, JSON.stringify(tx));
  } catch {
    // storage restricted
  }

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
    const json = decodeURIComponent(
      atob(base64)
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
    return { ok: false, message: params.get('error_description') || `साइन-इन नहीं हो सका (${errCode})।` };
  }

  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) {
    return { ok: false, message: 'साइन-इन प्रतिक्रिया अधूरी है — कृपया दोबारा प्रयास करें।' };
  }

  let tx: OidcTx | null = null;
  try {
    const raw = sessionStorage.getItem(TX_KEY);
    if (raw) tx = JSON.parse(raw) as OidcTx;
  } catch {
    tx = null;
  }
  if (!tx || tx.state !== state) {
    return { ok: false, message: 'सुरक्षा जाँच (OIDC state) विफल — कृपया दोबारा लॉगिन करें।' };
  }

  try {
    const deviceId = getDeviceId();
    const res = await fetch(`${getOidcApiOrigin()}/api/v1/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Tag the session created by this exchange with this browser's device.
        ...(deviceId ? { 'X-Device-Id': deviceId, 'X-Client-Platform': 'web' } : {}),
      },
      credentials: 'include',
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
      return { ok: false, message: body?.error_description || 'टोकन प्राप्त नहीं हुआ — कृपया दोबारा प्रयास करें।' };
    }

    const claims = decodeJwtPayload(String(body.id_token));
    const now = Math.floor(Date.now() / 1000);
    if (!claims || claims.aud !== OIDC_CLIENT_ID || claims.nonce !== tx.nonce || typeof claims.exp !== 'number' || claims.exp <= now) {
      clearAuthState();
      return { ok: false, message: 'सुरक्षा टोकन अमान्य है।' };
    }

    setAccessToken(String(body.access_token));
    bumpAuthGeneration();
    clearLegacyRefreshToken();
    setIdToken(String(body.id_token));

    try {
      sessionStorage.removeItem(TX_KEY);
    } catch {
      // ignore
    }

    return { ok: true, next: tx.next || '/portal' };
  } catch {
    return { ok: false, message: 'नेटवर्क त्रुटि — कृपया दोबारा प्रयास करें।' };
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
