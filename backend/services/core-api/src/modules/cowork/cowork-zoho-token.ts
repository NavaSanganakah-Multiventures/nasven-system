/** Zoho Books token lifetime, generation-bound refresh and auth retry. */
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { CoworkError } from './cowork.types';
import { getZohoConnection, refreshZohoToken, ZOHO_BOOKS_PROVIDER } from './cowork-connectors';
import type { ConnectionRow, ZohoTokenBundle } from './cowork-connectors';
import { createZohoRefreshAdmission, withZohoRefreshLock, type RefreshQuery } from './cowork-zoho-refresh-lock';

export interface ZohoAccess {
  token: string;
  organizationId: string | null;
  connectionId: string;
}

const admitRefresh = createZohoRefreshAdmission(env.DB_POOL_MAX);
const refreshInflight = new Map<string, Promise<ConnectionRow>>();

function accessFor(conn: ConnectionRow): ZohoAccess {
  return {
    token: CryptoEngine.decryptAes256Gcm(conn.access_token_encrypted as string),
    organizationId: conn.external_org_id,
    connectionId: conn.id,
  };
}

async function saveRefresh(q: RefreshQuery, conn: ConnectionRow, tokens: ZohoTokenBundle): Promise<ConnectionRow> {
  // A disconnect or new grant must not be overwritten by an old refresh.
  const result = await q(
    `UPDATE cowork_connections SET
       access_token_encrypted = $4, refresh_token_encrypted = $5,
       token_expires_at = $6, scopes = COALESCE($7, scopes), updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $1 AND provider = $2 AND id = $3 AND status = 'connected'
       AND access_token_encrypted = $8 AND refresh_token_encrypted = $9 RETURNING *`,
    [conn.user_id, ZOHO_BOOKS_PROVIDER, conn.id, CryptoEngine.encryptAes256Gcm(tokens.accessToken),
      tokens.refreshToken ? CryptoEngine.encryptAes256Gcm(tokens.refreshToken) : conn.refresh_token_encrypted,
      tokens.expiresAt.toISOString(), tokens.scopes ?? null, conn.access_token_encrypted, conn.refresh_token_encrypted]
  );
  if (!result.rows[0]) throw new CoworkError(409, 'ZOHO_CONNECTION_CHANGED', 'ज़ोहो कनेक्शन बदल गया — फिर प्रयास करें');
  return result.rows[0] as ConnectionRow;
}

export async function getZohoAccessToken(userId: string, rejected?: ZohoAccess): Promise<ZohoAccess> {
  // The persisted encrypted row is authoritative; no stale process-wide token cache.
  const conn = await getZohoConnection(userId);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स जुड़ा नहीं है — पहले कनेक्ट करें');
  }
  const current = accessFor(conn);
  if (rejected && rejected.connectionId !== current.connectionId) {
    throw new CoworkError(409, 'ZOHO_CONNECTION_CHANGED', 'ज़ोहो कनेक्शन बदल गया — फिर प्रयास करें');
  }
  const expiry = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
  if (expiry > Date.now() + 60_000 && current.token !== rejected?.token) return current;
  if (!conn.refresh_token_encrypted) {
    throw new CoworkError(409, 'ZOHO_RECONNECT_REQUIRED', 'ज़ोहो बुक्स का सत्र समाप्त हो गया है — Connectors से रीकनेक्ट करें');
  }
  // A new encrypted access token is a new generation, including reconnect.
  const key = `${conn.id}:${conn.access_token_encrypted}`;
  let inflight = refreshInflight.get(key);
  if (!inflight) {
    inflight = admitRefresh(() => withZohoRefreshLock(work => db.transaction(work), conn.id, async q => {
      // Another replica may have refreshed while this caller was waiting.
      // Read the authoritative generation on the locked transaction connection.
      const row = (await q(
        'SELECT * FROM cowork_connections WHERE user_id = $1 AND provider = $2',
        [userId, ZOHO_BOOKS_PROVIDER]
      )).rows[0] as ConnectionRow | undefined;
      if (!row || row.id !== conn.id || row.status !== 'connected' || !row.access_token_encrypted) {
        throw new CoworkError(409, 'ZOHO_CONNECTION_CHANGED', 'ज़ोहो कनेक्शन बदल गया — फिर प्रयास करें');
      }
      const expiry = row.token_expires_at ? new Date(row.token_expires_at).getTime() : 0;
      if (row.access_token_encrypted !== conn.access_token_encrypted && expiry > Date.now()) return row;
      if (!row.refresh_token_encrypted) {
        throw new CoworkError(409, 'ZOHO_RECONNECT_REQUIRED', 'ज़ोहो बुक्स का सत्र समाप्त हो गया है — Connectors से रीकनेक्ट करें');
      }
      return saveRefresh(q, row, await refreshZohoToken(
        CryptoEngine.decryptAes256Gcm(row.refresh_token_encrypted)
      ));
    }));
    refreshInflight.set(key, inflight);
    const cleanup = () => { if (refreshInflight.get(key) === inflight) refreshInflight.delete(key); };
    inflight.then(cleanup, cleanup);
  }
  return accessFor(await inflight);
}
