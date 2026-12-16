/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Session persistence.
 *
 * Kept in its own module (Rule 12) so org-resolution.helper stays small. The
 * public function is re-exported from org-resolution.helper for existing
 * callers.
 */

import { db } from '../../core/db/pool';

export interface SessionClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
  deviceId?: string | null;
  deviceName?: string | null;
  platform?: string | null;
}

/**
 * Inserts a new user session with defensive fallback when optional columns are
 * missing (pre-0076 client_id, pre-last_active_at, pre-0087 device columns).
 * A login from a device we have already seen updates that device's row in
 * place, so the device list never shows duplicates for the same install.
 */
export async function insertUserSession(
  userId: string,
  refreshHash: string,
  expiresAt: Date,
  clientContext?: SessionClientContext,
  clientId?: string | null
): Promise<string> {
  const ip = clientContext?.ipAddress || null;
  const ua = clientContext?.userAgent || null;
  const deviceId = clientContext?.deviceId || null;
  const deviceName = clientContext?.deviceName || null;
  const platform = clientContext?.platform || null;

  // One row per device, atomically: the partial unique index (migration 0087)
  // makes the re-login an upsert instead of delete-then-insert, so a failed
  // insert can never destroy the previous session and concurrent same-device
  // logins cannot leave duplicates.
  if (deviceId) {
    try {
      const res = await db.query(
        `INSERT INTO user_sessions
           (user_id, refresh_token_hash, expires_at, ip_address, user_agent,
            last_active_at, last_reauthenticated_at, client_id, device_id, device_name, platform)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, $6, $7, $8, $9)
         ON CONFLICT (user_id, device_id) WHERE device_id IS NOT NULL
         DO UPDATE SET
           refresh_token_hash = EXCLUDED.refresh_token_hash,
           previous_refresh_token_hash = NULL,
           refresh_rotated_at = NULL,
           last_reauthenticated_at = CURRENT_TIMESTAMP,
           expires_at = EXCLUDED.expires_at,
           ip_address = EXCLUDED.ip_address,
           user_agent = EXCLUDED.user_agent,
           last_active_at = CURRENT_TIMESTAMP,
           client_id = EXCLUDED.client_id,
           device_name = EXCLUDED.device_name,
           platform = EXCLUDED.platform
         RETURNING id`,
        [userId, refreshHash, expiresAt, ip, ua, clientId || null, deviceId, deviceName, platform]
      );
      return res.rows[0].id;
    } catch (err: any) {
      const message = err?.message || '';
      const schemaGap =
        /column .* does not exist/i.test(message) ||
        /no unique or exclusion constraint/i.test(message);
      if (!schemaGap) throw err;
      // Pre-0087 schema: no device columns or no unique index. Replace the
      // device's previous row manually, then use the legacy inserts below.
      await db.query(
        'DELETE FROM user_sessions WHERE user_id = $1 AND device_id = $2',
        [userId, deviceId]
      ).catch(() => {});
    }
  }

  // Tried in order; only a missing optional column moves to the next shape.
  // Each variant pairs its column list with an explicit VALUES clause so a
  // column can never be listed without a value.
  const variants: Array<{ cols: string; values: string; params: Array<string | Date | null> }> = [
    {
      cols: 'user_id, refresh_token_hash, expires_at, ip_address, user_agent, last_active_at, last_reauthenticated_at, client_id, device_id, device_name, platform',
      values: '($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, $6, $7, $8, $9)',
      params: [userId, refreshHash, expiresAt, ip, ua, clientId || null, deviceId, deviceName, platform],
    },
    {
      // Pre-0087 database: no device metadata columns (0088 reauth column included).
      cols: 'user_id, refresh_token_hash, expires_at, ip_address, user_agent, last_active_at, last_reauthenticated_at, client_id',
      values: '($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, $6)',
      params: [userId, refreshHash, expiresAt, ip, ua, clientId || null],
    },
    {
      // Pre-0076 database: no OAuth client binding column.
      cols: 'user_id, refresh_token_hash, expires_at, ip_address, user_agent, last_active_at',
      values: '($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)',
      params: [userId, refreshHash, expiresAt, ip, ua],
    },
    {
      // Very old database: no last_active_at column at all.
      cols: 'user_id, refresh_token_hash, expires_at, ip_address, user_agent',
      values: '($1, $2, $3, $4, $5)',
      params: [userId, refreshHash, expiresAt, ip, ua],
    },
  ];

  let lastError: unknown;
  for (const variant of variants) {
    try {
      const res = await db.query(
        `INSERT INTO user_sessions (${variant.cols}) VALUES ${variant.values} RETURNING id`,
        variant.params
      );
      return res.rows[0].id;
    } catch (err: any) {
      lastError = err;
      if (!/column .* does not exist/i.test(err?.message || '')) throw err;
    }
  }
  throw lastError;
}
