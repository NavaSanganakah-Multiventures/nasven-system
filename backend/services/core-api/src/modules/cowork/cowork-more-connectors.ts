/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage/access-token helpers for Cowork's additional OAuth connectors.
 */
import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { CoworkError } from './cowork.types';
import * as oauth from './cowork-more-connector-oauth';

export type MoreConnectorProvider = oauth.MoreConnectorProvider;
export const MORE_CONNECTOR_PROVIDERS = oauth.MORE_CONNECTOR_PROVIDERS;
export type MoreTokenBundle = oauth.MoreTokenBundle;

export interface MoreConnectionRow {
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
  return (await db.query<T>(text, params)).rows;
}

export const moreConnectorConfigured = oauth.moreConnectorConfigured;
export const moreConnectorName = oauth.moreConnectorName;
export const createMoreConnectorState = oauth.createMoreConnectorState;
export const consumeMoreConnectorState = oauth.consumeMoreConnectorState;
export const buildMoreConnectorAuthorizeUrl = oauth.buildMoreConnectorAuthorizeUrl;
export const exchangeMoreConnectorCode = oauth.exchangeMoreConnectorCode;
export const refreshMoreConnectorToken = oauth.refreshMoreConnectorToken;

export async function upsertMoreConnection(userId: string, provider: MoreConnectorProvider, tokens: MoreTokenBundle): Promise<void> {
  await q(
    `INSERT INTO cowork_connections
       (user_id, provider, status, access_token_encrypted, refresh_token_encrypted, token_expires_at, scopes, external_org_id)
     VALUES ($1, $2, 'connected', $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, provider) DO UPDATE SET
       status = 'connected',
       access_token_encrypted = EXCLUDED.access_token_encrypted,
       refresh_token_encrypted = COALESCE(EXCLUDED.refresh_token_encrypted, cowork_connections.refresh_token_encrypted),
       token_expires_at = EXCLUDED.token_expires_at,
       scopes = COALESCE(EXCLUDED.scopes, cowork_connections.scopes),
       external_org_id = COALESCE(EXCLUDED.external_org_id, cowork_connections.external_org_id),
       updated_at = CURRENT_TIMESTAMP`,
    [
      userId,
      provider,
      CryptoEngine.encryptAes256Gcm(tokens.accessToken),
      tokens.refreshToken ? CryptoEngine.encryptAes256Gcm(tokens.refreshToken) : null,
      tokens.expiresAt.toISOString(),
      tokens.scopes ?? null,
      tokens.externalId ?? null,
    ]
  );
}

export async function getMoreConnection(userId: string, provider: MoreConnectorProvider): Promise<MoreConnectionRow | null> {
  const rows = await q<MoreConnectionRow>('SELECT * FROM cowork_connections WHERE user_id = $1 AND provider = $2', [userId, provider]);
  return rows[0] ?? null;
}

export async function deleteMoreConnection(userId: string, provider: MoreConnectorProvider): Promise<void> {
  await q('DELETE FROM cowork_connections WHERE user_id = $1 AND provider = $2', [userId, provider]);
}

export function publicMoreConnectionView(conn: MoreConnectionRow | null) {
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

export async function getMoreAccessToken(userId: string, provider: MoreConnectorProvider): Promise<string> {
  const conn = await getMoreConnection(userId, provider);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', `${oauth.moreConnectorName(provider)} connected nahi hai`);
  }
  const expiresAtMs = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
  if (expiresAtMs > Date.now() + 60_000) {
    return CryptoEngine.decryptAes256Gcm(conn.access_token_encrypted);
  }
  if (!conn.refresh_token_encrypted) {
    throw new CoworkError(409, 'TOKEN_EXPIRED', `${oauth.moreConnectorName(provider)} session expire ho gaya; reconnect karein`);
  }
  const refreshed = await refreshMoreConnectorToken(provider, CryptoEngine.decryptAes256Gcm(conn.refresh_token_encrypted));
  await upsertMoreConnection(userId, provider, refreshed);
  return refreshed.accessToken;
}
