/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork connectors — Zoho Books OAuth state, token exchange and encrypted per-user connection storage (migration 0090).
 * Patterns reused: modules/payments/zoho.client.ts (token endpoint) and client-work GitHub connect (CryptoEngine AES-256-GCM encrypted columns). Zoho API reads live in cowork-zoho.ts.
 */

import crypto from 'node:crypto';
import { env } from '../../core/config/env';
import { integrations } from '../../core/config/env.integrations';
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { CoworkError } from './cowork.types';
import { ZOHO_BOOKS_SCOPE, zohoScopesSatisfied } from './cowork-zoho-modules';

export const ZOHO_BOOKS_PROVIDER = 'zoho_books';

const ZOHO_AUTH_URL = 'https://accounts.zoho.in/oauth/v2/auth';
const ZOHO_TOKEN_URL = 'https://accounts.zoho.in/oauth/v2/token';
// Zoho Books scope lives with the module registry (cowork-zoho-modules.ts).
export { ZOHO_BOOKS_SCOPE };

export function zohoBooksConfigured(): boolean {
  return Boolean(integrations.zohoBooksClientId() && integrations.zohoBooksClientSecret());
}

export function zohoRedirectUri(): string {
  return (
    integrations.coworkZohoRedirectUri() ||
    `${env.API_PUBLIC_URL}/api/v1/cowork/connectors/zoho-books/callback`
  );
}

export interface ConnectionRow {
  id: string;
  user_id: string;
  provider: string;
  status: string;
  access_token_encrypted: string | null;
  refresh_token_encrypted: string | null;
  token_expires_at: string | Date | null;
  scopes: string | null;
  external_org_id: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

/* ---------------- OAuth state (hashed, single-use, 10 min) ---------------- */

export async function createZohoState(userId: string): Promise<string> {
  // Purge this user's stale states so the table cannot grow via start spam.
  await q('DELETE FROM cowork_oauth_states WHERE user_id = $1 AND provider = $2', [
    userId,
    ZOHO_BOOKS_PROVIDER,
  ]);
  const raw = crypto.randomBytes(32).toString('hex');
  await q(
    `INSERT INTO cowork_oauth_states (state_hash, user_id, provider, expires_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '10 minutes')`,
    [CryptoEngine.sha256(raw), userId, ZOHO_BOOKS_PROVIDER]
  );
  return raw;
}

export async function consumeZohoState(rawState: string | undefined): Promise<string | null> {
  if (!rawState) return null;
  const rows = await q<{ user_id: string }>(
    `DELETE FROM cowork_oauth_states
     WHERE state_hash = $1 AND provider = $2 AND expires_at > CURRENT_TIMESTAMP RETURNING user_id`,
    [CryptoEngine.sha256(rawState), ZOHO_BOOKS_PROVIDER]
  );
  return rows[0]?.user_id ?? null;
}

export function buildZohoAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: integrations.zohoBooksClientId(),
    scope: ZOHO_BOOKS_SCOPE,
    redirect_uri: zohoRedirectUri(),
    state,
    // Zoho only returns a refresh_token when the consent screen is shown;
    // without this, a re-connect after Disconnect stores access-only and
    // the session dies when the 1-hour access token expires.
    prompt: 'consent',
  });
  return `${ZOHO_AUTH_URL}?${params.toString()}`;
}

/* ---------------- Token exchange / refresh ---------------- */

interface ZohoTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

async function zohoTokenRequest(form: URLSearchParams): Promise<ZohoTokenResponse> {
  let res: Response;
  try {
    res = await fetch(ZOHO_TOKEN_URL, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो से संपर्क नहीं हो पाया');
  }
  const data = (await res.json().catch(() => null)) as ZohoTokenResponse | null;
  if (!res.ok || !data?.access_token) {
    throw new CoworkError(
      502,
      'CONNECTOR_UPSTREAM_ERROR',
      data?.error_description || data?.error || 'ज़ोहो से टोकन नहीं मिला'
    );
  }
  return data;
}

export interface ZohoTokenBundle {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  scopes?: string;
}

function toBundle(data: ZohoTokenResponse): ZohoTokenBundle {
  return {
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + Math.max(300, data.expires_in ?? 3600) * 1000),
    scopes: data.scope,
  };
}

export async function exchangeZohoCode(code: string): Promise<ZohoTokenBundle> {
  return toBundle(
    await zohoTokenRequest(
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: integrations.zohoBooksClientId(),
        client_secret: integrations.zohoBooksClientSecret(),
        redirect_uri: zohoRedirectUri(),
        code,
      })
    )
  );
}

export async function refreshZohoToken(refreshToken: string): Promise<ZohoTokenBundle> {
  return toBundle(
    await zohoTokenRequest(
      new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: integrations.zohoBooksClientId(),
        client_secret: integrations.zohoBooksClientSecret(),
        refresh_token: refreshToken,
      })
    )
  );
}

/* ---------------- Connection storage (encrypted tokens only) ---------------- */

export async function upsertZohoConnection(
  userId: string,
  tokens: ZohoTokenBundle
): Promise<void> {
  clearTokenCache(userId);
  await q(
    `INSERT INTO cowork_connections
       (user_id, provider, status, access_token_encrypted, refresh_token_encrypted, token_expires_at, scopes)
     VALUES ($1, $2, 'connected', $3, $4, $5, $6)
     ON CONFLICT (user_id, provider) DO UPDATE SET
       status = 'connected',
       access_token_encrypted = EXCLUDED.access_token_encrypted,
       refresh_token_encrypted = COALESCE(EXCLUDED.refresh_token_encrypted, cowork_connections.refresh_token_encrypted),
       token_expires_at = EXCLUDED.token_expires_at,
       scopes = COALESCE(EXCLUDED.scopes, cowork_connections.scopes),
       updated_at = CURRENT_TIMESTAMP`,
    [
      userId,
      ZOHO_BOOKS_PROVIDER,
      CryptoEngine.encryptAes256Gcm(tokens.accessToken),
      tokens.refreshToken ? CryptoEngine.encryptAes256Gcm(tokens.refreshToken) : null,
      tokens.expiresAt.toISOString(),
      tokens.scopes ?? null,
    ]
  );
}

export async function getZohoConnection(userId: string): Promise<ConnectionRow | null> {
  const rows = await q<ConnectionRow>(
    'SELECT * FROM cowork_connections WHERE user_id = $1 AND provider = $2',
    [userId, ZOHO_BOOKS_PROVIDER]
  );
  return rows[0] ?? null;
}

export async function deleteZohoConnection(userId: string): Promise<void> {
  clearTokenCache(userId);
  await q('DELETE FROM cowork_connections WHERE user_id = $1 AND provider = $2', [
    userId,
    ZOHO_BOOKS_PROVIDER,
  ]);
}

export function publicConnectionView(conn: ConnectionRow | null) {
  if (!conn) return null;
  return {
    id: conn.id,
    provider: conn.provider,
    status: conn.status,
    scopes: conn.scopes,
    scopes_current: zohoScopesSatisfied(conn.scopes),
    external_org_id: conn.external_org_id,
    connected_at: conn.created_at,
    updated_at: conn.updated_at,
  };
}

/* ---------------- Access-token cache (per user, short-lived) ---------------- */

const tokenCache = new Map<string, { token: string; expiresAtMs: number }>();

export function getCachedToken(userId: string): string | null {
  const cached = tokenCache.get(userId);
  if (cached && cached.expiresAtMs > Date.now() + 60_000) return cached.token;
  return null;
}

export function setCachedToken(userId: string, token: string, expiresAtMs: number): void {
  tokenCache.set(userId, { token, expiresAtMs });
}

export function clearTokenCache(userId: string): void {
  tokenCache.delete(userId);
}
