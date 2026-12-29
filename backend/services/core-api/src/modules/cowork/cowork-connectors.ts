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
    // Zoho Books defaults to online/access-only unless offline is explicit.
    // Consent + offline requests a new durable refresh grant on reconnect.
    access_type: 'offline',
    prompt: 'consent',
  });
  return `${ZOHO_AUTH_URL}?${params.toString()}`;
}

/* ---------------- Token exchange / refresh ---------------- */

interface ZohoTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number | string;
  api_domain?: string;
  scope?: string;
  error?: string;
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
  if (!res.ok || typeof data?.access_token !== 'string' || !data.access_token.trim()) {
    if (data?.error === 'invalid_code' && form.get('grant_type') === 'refresh_token') {
      throw new CoworkError(409, 'ZOHO_RECONNECT_REQUIRED', 'ज़ोहो की अनुमति समाप्त हो गई है — Connectors से रीकनेक्ट करें');
    }
    if (data?.error === 'invalid_client' || data?.error === 'invalid_client_secret') {
      throw new CoworkError(503, 'ZOHO_CLIENT_CONFIG', 'ज़ोहो ऐप का विन्यास या डेटा सेंटर जाँचें — प्रशासक से संपर्क करें');
    }
    throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो से टोकन नहीं मिला — थोड़ी देर में फिर प्रयास करें');
  }
  // This connector is explicitly India-only; never follow a token-returned URL.
  if (data.api_domain && !/^(?:https:\/\/)?(?:www\.zohoapis\.in|api\.zoho\.in)(?:\/books\/v3)?\/?$/i.test(data.api_domain)) {
    throw new CoworkError(409, 'ZOHO_REGION_MISMATCH', 'यह संयोजन केवल Zoho India खाते के लिए है');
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
  const seconds = Number(data.expires_in ?? 3600);
  if (!Number.isFinite(seconds) || seconds <= 0) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो टोकन की अवधि अमान्य है');
  return {
    accessToken: data.access_token as string,
    refreshToken: typeof data.refresh_token === 'string' && data.refresh_token.trim() ? data.refresh_token : undefined,
    expiresAt: new Date(Date.now() + Math.min(3600, seconds) * 1000),
    scopes: data.scope,
  };
}

export async function exchangeZohoCode(code: string): Promise<ZohoTokenBundle> {
  const bundle = toBundle(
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
  if (!bundle.refreshToken) throw new CoworkError(409, 'ZOHO_RECONNECT_REQUIRED', 'ज़ोहो से स्थायी अनुमति नहीं मिली — फिर से रीकनेक्ट करें');
  // Zoho omits scope when it matches the requested grant (OAuth 2.0).
  return { ...bundle, scopes: bundle.scopes ?? ZOHO_BOOKS_SCOPE };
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
  if (!tokens.refreshToken) throw new CoworkError(409, 'ZOHO_RECONNECT_REQUIRED', 'ज़ोहो से स्थायी अनुमति नहीं मिली — फिर से रीकनेक्ट करें');
  await q(
    `INSERT INTO cowork_connections
       (user_id, provider, status, access_token_encrypted, refresh_token_encrypted, token_expires_at, scopes)
     VALUES ($1, $2, 'connected', $3, $4, $5, $6)
     ON CONFLICT (user_id, provider) DO UPDATE SET
       id = EXCLUDED.id, -- New consent changes grant identity; refresh never changes id.
       status = 'connected',
       access_token_encrypted = EXCLUDED.access_token_encrypted,
       refresh_token_encrypted = EXCLUDED.refresh_token_encrypted,
       token_expires_at = EXCLUDED.token_expires_at,
       scopes = COALESCE(EXCLUDED.scopes, cowork_connections.scopes),
       updated_at = CURRENT_TIMESTAMP`,
    [
      userId,
      ZOHO_BOOKS_PROVIDER,
      CryptoEngine.encryptAes256Gcm(tokens.accessToken),
      CryptoEngine.encryptAes256Gcm(tokens.refreshToken),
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
    reauthorization_required: !conn.refresh_token_encrypted,
    external_org_id: conn.external_org_id,
    connected_at: conn.created_at,
    updated_at: conn.updated_at,
  };
}
