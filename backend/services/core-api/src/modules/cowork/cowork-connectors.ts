/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork external connectors — Zoho Books (OAuth, per-user connection).
 *
 * Patterns reused from the existing codebase:
 * - Token calls: modules/payments/zoho.client.ts (accounts.zoho.in token
 *   endpoint, Zoho-oauthtoken header, 60s early-refresh skew).
 * - Token storage: modules/client-work GitHub connect (AES-256-GCM via
 *   CryptoEngine.encryptAes256Gcm, encrypted columns only in DB).
 * - OAuth state: hashed (sha256), single-use, 10-minute expiry in DB
 *   (multi-instance safe, unlike the GitHub in-memory map).
 */

import crypto from 'node:crypto';
import { env } from '../../core/config/env';
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { CoworkError } from './cowork.service';

export const ZOHO_BOOKS_PROVIDER = 'zoho_books';

const ZOHO_AUTH_URL = 'https://accounts.zoho.in/oauth/v2/auth';
const ZOHO_TOKEN_URL = 'https://accounts.zoho.in/oauth/v2/token';
const ZOHO_API_BASE = 'https://www.zohoapis.in/books/v3';
const ZOHO_BOOKS_SCOPE = 'ZohoBooks.fullaccess.all';

export function zohoBooksConfigured(): boolean {
  return Boolean(env.ZOHO_BOOKS_CLIENT_ID && env.ZOHO_BOOKS_CLIENT_SECRET);
}

export function zohoRedirectUri(): string {
  return (
    env.COWORK_ZOHO_REDIRECT_URI ||
    `${env.API_PUBLIC_URL}/api/v1/cowork/connectors/zoho-books/callback`
  );
}

interface ConnectionRow {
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

/* ---------------- OAuth state ---------------- */

export async function createZohoState(userId: string): Promise<string> {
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
     WHERE state_hash = $1 AND expires_at > CURRENT_TIMESTAMP RETURNING user_id`,
    [CryptoEngine.sha256(rawState)]
  );
  return rows[0]?.user_id ?? null;
}

export function buildZohoAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: env.ZOHO_BOOKS_CLIENT_ID,
    scope: ZOHO_BOOKS_SCOPE,
    redirect_uri: zohoRedirectUri(),
    state,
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

export async function exchangeZohoCode(code: string): Promise<ZohoTokenBundle> {
  const data = await zohoTokenRequest(
    new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: env.ZOHO_BOOKS_CLIENT_ID,
      client_secret: env.ZOHO_BOOKS_CLIENT_SECRET,
      redirect_uri: zohoRedirectUri(),
      code,
    })
  );
  return {
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + Math.max(300, data.expires_in ?? 3600) * 1000),
    scopes: data.scope,
  };
}

async function refreshZohoToken(refreshToken: string): Promise<ZohoTokenBundle> {
  const data = await zohoTokenRequest(
    new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.ZOHO_BOOKS_CLIENT_ID,
      client_secret: env.ZOHO_BOOKS_CLIENT_SECRET,
      refresh_token: refreshToken,
    })
  );
  return {
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + Math.max(300, data.expires_in ?? 3600) * 1000),
    scopes: data.scope,
  };
}

/* ---------------- Connection storage ---------------- */

export async function upsertZohoConnection(
  userId: string,
  tokens: ZohoTokenBundle
): Promise<void> {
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
  await q('DELETE FROM cowork_connections WHERE user_id = $1 AND provider = $2', [
    userId,
    ZOHO_BOOKS_PROVIDER,
  ]);
  tokenCache.delete(userId);
}

export function publicConnectionView(conn: ConnectionRow | null) {
  if (!conn) return null;
  return {
    id: conn.id,
    provider: conn.provider,
    status: conn.status,
    scopes: conn.scopes,
    external_org_id: conn.external_org_id,
    connected_at: conn.created_at,
    updated_at: conn.updated_at,
  };
}

/* ---------------- Access token (cached + refresh) ---------------- */

const tokenCache = new Map<string, { token: string; expiresAtMs: number }>();

export async function getZohoAccessToken(
  userId: string,
  forceRefresh = false
): Promise<{ token: string; organizationId: string | null }> {
  const conn = await getZohoConnection(userId);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स जुड़ा नहीं है — पहले कनेक्ट करें');
  }
  const cached = tokenCache.get(userId);
  if (!forceRefresh && cached && cached.expiresAtMs > Date.now() + 60_000) {
    return { token: cached.token, organizationId: conn.external_org_id };
  }
  const expiresAtMs = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
  if (!forceRefresh && expiresAtMs > Date.now() + 60_000) {
    const token = CryptoEngine.decryptAes256Gcm(conn.access_token_encrypted);
    tokenCache.set(userId, { token, expiresAtMs });
    return { token, organizationId: conn.external_org_id };
  }
  if (!conn.refresh_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स का सत्र समाप्त हो गया है — फिर से कनेक्ट करें');
  }
  const refreshed = await refreshZohoToken(
    CryptoEngine.decryptAes256Gcm(conn.refresh_token_encrypted)
  );
  await upsertZohoConnection(userId, refreshed);
  tokenCache.set(userId, {
    token: refreshed.accessToken,
    expiresAtMs: refreshed.expiresAt.getTime(),
  });
  return { token: refreshed.accessToken, organizationId: conn.external_org_id };
}

/* ---------------- Books API ---------------- */

export interface ZohoInvoiceSummary {
  id: string;
  number: string;
  customer: string;
  total: number;
  balance: number;
  status: string;
  date: string;
}

export async function listZohoInvoices(
  userId: string,
  organizationId: string,
  page = 1
): Promise<ZohoInvoiceSummary[]> {
  const orgId = (organizationId || '').trim();
  if (!orgId) {
    throw new CoworkError(400, 'INVALID_INPUT', 'organization_id आवश्यक है');
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const { token } = await getZohoAccessToken(userId, attempt === 1);
    let res: Response;
    try {
      res = await fetch(
        `${ZOHO_API_BASE}/invoices?organization_id=${encodeURIComponent(orgId)}&per_page=25&page=${page}`,
        {
          headers: { Authorization: `Zoho-oauthtoken ${token}` },
          signal: AbortSignal.timeout(20000),
        }
      );
    } catch {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से संपर्क नहीं हो पाया');
    }
    if (res.status === 401 && attempt === 0) {
      tokenCache.delete(userId);
      continue;
    }
    if (!res.ok) {
      throw new CoworkError(
        502,
        'CONNECTOR_UPSTREAM_ERROR',
        `ज़ोहो बुक्स से इनवॉयस नहीं मिले (HTTP ${res.status})`
      );
    }
    const data = (await res.json().catch(() => null)) as {
      invoices?: Array<Record<string, unknown>>;
    } | null;
    return (data?.invoices ?? []).map((inv) => ({
      id: String(inv.invoice_id ?? ''),
      number: String(inv.invoice_number ?? ''),
      customer: String(inv.customer_name ?? ''),
      total: Number(inv.total ?? 0),
      balance: Number(inv.balance ?? 0),
      status: String(inv.status ?? ''),
      date: String(inv.date ?? ''),
    }));
  }
  throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से इनवॉयस नहीं मिले');
}
