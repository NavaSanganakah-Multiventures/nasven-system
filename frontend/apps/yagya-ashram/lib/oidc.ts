'use client';

// OpenID Connect (OIDC) Authorization Code + PKCE client for @nasven/yagya-ashram.

export const OIDC_CLIENT_ID =
  process.env.NEXT_PUBLIC_OIDC_CLIENT_ID || 'nasven_yagya_web';

const TX_KEY = 'yagya_oidc_tx';
const ACCESS_KEY = 'nasven_access_token';
const REFRESH_KEY = 'nasven_refresh_token';
const ID_TOKEN_KEY = 'nasven_id_token';
const USER_KEY = 'yagya_oidc_user';

export interface OidcUser {
  sub: string;
  name: string;
  email: string;
}

interface OidcTx {
  verifier: string;
  state: string;
  nonce: string;
  redirectUri: string;
}

export function getApiOrigin(): string {
  const override = process.env.NEXT_PUBLIC_CORE_API_URL?.replace(/\/+$/, '');
  if (override) return override;
  if (typeof window !== 'undefined') {
    const h = window.location.hostname;
    if (h === 'localhost') return 'http://localhost:3000';
    if (h === '127.0.0.1') return 'http://127.0.0.1:3000';
  }
  return 'https://api.nasven.com';
}

function getAccountOrigin(): string {
  const override = process.env.NEXT_PUBLIC_ACCOUNT_URL?.replace(/\/+$/, '');
  if (override) return override;
  if (typeof window !== 'undefined') {
    const h = window.location.hostname;
    if (h === 'localhost' || h === '127.0.0.1') return 'http://localhost:3108';
  }
  return 'https://account.nasven.com';
}

function base64Url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomStr(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return base64Url(arr);
}

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

function decodeClaims(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=');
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

export async function startOidcLogin(mode: 'login' | 'register' = 'login'): Promise<void> {
  const verifier = randomStr(32);
  const state = randomStr(24);
  const nonce = randomStr(24);
  const challenge = await pkceChallenge(verifier);
  const redirectUri = `${window.location.origin}/auth/callback`;

  sessionStorage.setItem(TX_KEY, JSON.stringify({ verifier, state, nonce, redirectUri } satisfies OidcTx));

  const authUrl = new URL(`${getApiOrigin()}/api/v1/oauth/authorize`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', OIDC_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'openid profile email');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  if (mode === 'register') {
    const reg = new URL(`${getAccountOrigin()}/register`);
    reg.searchParams.set('return_to', authUrl.toString());
    window.location.assign(reg.toString());
    return;
  }
  window.location.assign(authUrl.toString());
}

export async function completeOidcCallback(
  params: URLSearchParams
): Promise<{ ok: true } | { ok: false; message: string }> {
  const err = params.get('error');
  if (err) {
    return { ok: false, message: params.get('error_description') || `OpenID त्रुटि (${err})` };
  }
  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) return { ok: false, message: 'OpenID कॉलबैक अधूरा है।' };

  let tx: OidcTx | null = null;
  try {
    const raw = sessionStorage.getItem(TX_KEY);
    if (raw) tx = JSON.parse(raw) as OidcTx;
  } catch {
    tx = null;
  }
  if (!tx || tx.state !== state) {
    return { ok: false, message: 'OIDC state सत्यापित नहीं हो सका।' };
  }

  const res = await fetch(`${getApiOrigin()}/api/v1/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
    return { ok: false, message: body?.error_description || 'OpenID टोकन एक्सचेंज विफल रहा।' };
  }

  const claims = decodeClaims(String(body.id_token));
  const now = Math.floor(Date.now() / 1000);
  if (
    !claims ||
    claims.aud !== OIDC_CLIENT_ID ||
    claims.nonce !== tx.nonce ||
    typeof claims.exp !== 'number' ||
    claims.exp <= now
  ) {
    return { ok: false, message: 'id_token सत्यापन विफल रहा।' };
  }

  localStorage.setItem(ACCESS_KEY, String(body.access_token));
  if (body.refresh_token) localStorage.setItem(REFRESH_KEY, String(body.refresh_token));
  localStorage.setItem(ID_TOKEN_KEY, String(body.id_token));
  localStorage.setItem(
    USER_KEY,
    JSON.stringify({
      sub: String(claims.sub || ''),
      name: String(claims.name || 'यजमान'),
      email: String(claims.email || ''),
    } satisfies OidcUser)
  );
  sessionStorage.removeItem(TX_KEY);
  return { ok: true };
}

export function getStoredOidcUser(): OidcUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const token = localStorage.getItem(ACCESS_KEY);
    const idToken = localStorage.getItem(ID_TOKEN_KEY);
    const raw = localStorage.getItem(USER_KEY);
    if (!token || !idToken || !raw) return null;
    const claims = decodeClaims(idToken);
    const now = Math.floor(Date.now() / 1000);
    if (!claims || typeof claims.exp !== 'number' || claims.exp <= now) {
      return null;
    }
    return JSON.parse(raw) as OidcUser;
  } catch {
    return null;
  }
}

export function logoutOidc(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(ID_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  const url = new URL(`${getApiOrigin()}/api/v1/oauth/logout`);
  url.searchParams.set('post_logout_redirect_uri', `${window.location.origin}/auth`);
  window.location.assign(url.toString());
}
