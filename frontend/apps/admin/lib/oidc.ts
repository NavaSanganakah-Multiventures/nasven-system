'use client';

// OpenID Connect (OIDC) Authorization Code + PKCE client for @nasven/admin.
// Uses prompt=login so Superadmin Console never silently reuses a casual portal session.

import { setAdminSession } from './use-admin-session';
import { deviceHeaders } from './device-id';

export const ADMIN_OIDC_CLIENT_ID =
  process.env.NEXT_PUBLIC_OIDC_CLIENT_ID || 'nasven_admin_web';

const TX_KEY = 'nasven_admin_oidc_tx';

export function getAdminOidcApiOrigin(): string {
  const override = process.env.NEXT_PUBLIC_OIDC_API_ORIGIN?.replace(/\/+$/, '');
  if (override) return override;
  if (typeof window !== 'undefined') {
    const h = window.location.hostname;
    if (h === 'localhost') return 'http://localhost:3000';
    if (h === '127.0.0.1') return 'http://127.0.0.1:3000';
  }
  return 'https://api.nasven.com';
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

interface AdminOidcTx {
  verifier: string;
  state: string;
  nonce: string;
  redirectUri: string;
  createdAt?: number;
}

const TX_BACKUP_KEY = `${TX_KEY}_backup`;
const TX_TTL_MS = 10 * 60_000;

function parseStoredTx(raw: string | null): AdminOidcTx | null {
  if (!raw) return null;
  try {
    const tx = JSON.parse(raw) as AdminOidcTx;
    return tx && typeof tx.verifier === 'string' && typeof tx.state === 'string' && typeof tx.nonce === 'string' && typeof tx.redirectUri === 'string' ? tx : null;
  } catch { return null; }
}

function readStoredTx(): AdminOidcTx | null {
  try { const tx = parseStoredTx(sessionStorage.getItem(TX_KEY)); if (tx) return tx; } catch { /* restricted */ }
  try { return parseStoredTx(localStorage.getItem(TX_BACKUP_KEY)); } catch { return null; }
}

function storeTx(tx: AdminOidcTx): void {
  const raw = JSON.stringify(tx);
  try { sessionStorage.setItem(TX_KEY, raw); } catch { /* restricted */ }
  try { localStorage.setItem(TX_BACKUP_KEY, raw); } catch { /* restricted */ }
}

function clearStoredTx(): void {
  try { sessionStorage.removeItem(TX_KEY); } catch { /* ignore */ }
  try { localStorage.removeItem(TX_BACKUP_KEY); } catch { /* ignore */ }
}

export async function startAdminOidcLogin(): Promise<void> {
  if (typeof window === 'undefined') return;
  const redirectUri = `${window.location.origin}/auth/callback`;
  // Reuse a fresh in-flight transaction (double-click/tab races previously
  // overwrote the first attempt and failed its callback state check).
  const existing = readStoredTx();
  const tx: AdminOidcTx =
    existing && existing.redirectUri === redirectUri && (!existing.createdAt || Date.now() - existing.createdAt < TX_TTL_MS)
      ? existing
      : { verifier: randomStr(32), state: randomStr(24), nonce: randomStr(24), redirectUri, createdAt: Date.now() };
  if (tx !== existing) storeTx(tx);
  const { verifier, state, nonce } = tx;
  const challenge = await pkceChallenge(verifier);

  const authUrl = new URL(`${getAdminOidcApiOrigin()}/api/v1/oauth/authorize`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', ADMIN_OIDC_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'openid profile email');
  authUrl.searchParams.set('prompt', 'login');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  window.location.assign(authUrl.toString());
}

export async function completeAdminOidcCallback(
  params: URLSearchParams
): Promise<{ ok: true } | { ok: false; message: string }> {
  const err = params.get('error');
  if (err) {
    return { ok: false, message: params.get('error_description') || `OpenID त्रुटि (${err})` };
  }
  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) return { ok: false, message: 'OpenID कॉलबैक अधूरा है।' };

  const tx = readStoredTx();
  if (!tx || tx.state !== state) {
    clearStoredTx();
    return { ok: false, message: 'OIDC सुरक्षा state मेल नहीं खाया। कृपया पुनः लॉगिन करें।' };
  }

  let res: Response;
  try {
    res = await fetch(`${getAdminOidcApiOrigin()}/api/v1/oauth/token`, {
      method: 'POST',
      // Required cross-origin so the HttpOnly SSO cookies set by the token
      // endpoint are stored by the browser (#591).
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...deviceHeaders() },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        client_id: ADMIN_OIDC_CLIENT_ID,
        redirect_uri: tx.redirectUri,
        code_verifier: tx.verifier,
      }),
    });
  } catch {
    return { ok: false, message: 'OpenID सत्यापन के दौरान नेटवर्क त्रुटि हुई।' };
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.access_token || !body?.id_token) {
    return { ok: false, message: body?.error_description || 'OpenID टोकन एक्सचेंज विफल रहा।' };
  }

  const claims = decodeClaims(String(body.id_token));
  const now = Math.floor(Date.now() / 1000);
  if (
    !claims ||
    claims.aud !== ADMIN_OIDC_CLIENT_ID ||
    claims.nonce !== tx.nonce ||
    typeof claims.exp !== 'number' ||
    claims.exp <= now
  ) {
    return { ok: false, message: 'id_token सत्यापन विफल रहा।' };
  }

  if (claims.is_superadmin !== true) {
    return { ok: false, message: 'पहुँच अस्वीकृत: केवल अधिकृत सुपरएडमिन ही प्रवेश कर सकते हैं।' };
  }

  setAdminSession(
    String(body.access_token),
    {
      id: claims.sub,
      email: claims.email,
      fullName: claims.name,
      orgId: claims.org_id,
      role: claims.role,
      isSuperAdmin: true,
    },
    body.refresh_token ? String(body.refresh_token) : null
  );
  clearStoredTx();
  return { ok: true };
}
