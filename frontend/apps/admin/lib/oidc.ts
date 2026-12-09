'use client';

// OpenID Connect (OIDC) Authorization Code + PKCE client for @nasven/admin.
// Uses prompt=login so Superadmin Console never silently reuses a casual portal session.

import { setAdminSession } from './use-admin-session';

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

export async function startAdminOidcLogin(): Promise<void> {
  if (typeof window === 'undefined') return;
  const verifier = randomStr(32);
  const state = randomStr(24);
  const nonce = randomStr(24);
  const challenge = await pkceChallenge(verifier);
  const redirectUri = `${window.location.origin}/auth/callback`;

  sessionStorage.setItem(TX_KEY, JSON.stringify({ verifier, state, nonce, redirectUri }));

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

  let tx: { verifier: string; state: string; nonce: string; redirectUri: string } | null = null;
  try {
    const raw = sessionStorage.getItem(TX_KEY);
    if (raw) tx = JSON.parse(raw);
  } catch {
    tx = null;
  }
  if (!tx || tx.state !== state) {
    return { ok: false, message: 'OIDC सुरक्षा state मेल नहीं खाया।' };
  }

  const res = await fetch(`${getAdminOidcApiOrigin()}/api/v1/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      client_id: ADMIN_OIDC_CLIENT_ID,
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
  sessionStorage.removeItem(TX_KEY);
  return { ok: true };
}
