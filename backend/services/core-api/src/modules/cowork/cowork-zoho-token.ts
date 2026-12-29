/** Zoho Books token lifetime, generation-bound refresh and auth retry. */
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { CoworkError } from './cowork.types';
import { getZohoConnection, refreshZohoToken, ZOHO_BOOKS_PROVIDER } from './cowork-connectors';
import type { ConnectionRow, ZohoTokenBundle } from './cowork-connectors';

export interface ZohoAccess {
  token: string;
  organizationId: string | null;
  connectionId: string;
  /** Internal opaque fingerprint; never part of a public connector view. */
  generation?: string | null;
}

const refreshInflight = new Map<string, Promise<ConnectionRow>>();

function accessFor(conn: ConnectionRow): ZohoAccess {
  return {
    token: CryptoEngine.decryptAes256Gcm(conn.access_token_encrypted as string),
    organizationId: conn.external_org_id,
    connectionId: conn.id,
    generation: conn.refresh_token_encrypted ? CryptoEngine.sha256(conn.refresh_token_encrypted) : null,
  };
}

async function saveRefresh(conn: ConnectionRow, tokens: ZohoTokenBundle): Promise<ConnectionRow> {
  // A disconnect or new grant must not be overwritten by an old refresh.
  const result = await db.query<ConnectionRow>(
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
  return result.rows[0];
}

export async function getZohoAccessToken(userId: string, rejected?: ZohoAccess): Promise<ZohoAccess> {
  // The persisted encrypted row is authoritative; no stale process-wide token cache.
  const conn = await getZohoConnection(userId);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स जुड़ा नहीं है — पहले कनेक्ट करें');
  }
  const current = accessFor(conn);
  if (rejected && (rejected.connectionId !== current.connectionId || rejected.generation !== current.generation)) {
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
    inflight = (async () => saveRefresh(conn, await refreshZohoToken(
      CryptoEngine.decryptAes256Gcm(conn.refresh_token_encrypted as string)
    )))();
    refreshInflight.set(key, inflight);
    const cleanup = () => { if (refreshInflight.get(key) === inflight) refreshInflight.delete(key); };
    inflight.then(cleanup, cleanup);
  }
  return accessFor(await inflight);
}
