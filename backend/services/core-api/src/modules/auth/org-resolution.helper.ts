/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization & Session Defensive Resolution Helper
 * Guarantees valid UUID master org resolution and last_active_at backward compatibility.
 * Rule 12 compliant: Sub-250 lines modular service helper.
 */

import { db } from '../../core/db/pool';
import { sessionPolicy } from '../../core/security/session-policy';

export const DEFAULT_MASTER_ORG_ID = '00000000-0000-0000-0000-000000000001';

/**
 * Ensures a valid Master Organization row exists in PostgreSQL and returns its UUID.
 */
export async function ensureMasterOrgId(): Promise<string> {
  const masterOrg = await db.query(
    `SELECT id FROM organizations
     WHERE slug = 'navasanganakah' OR id = $1 OR is_active = TRUE
     ORDER BY (id = $1) DESC, (slug = 'navasanganakah') DESC, created_at ASC
     LIMIT 1`,
    [DEFAULT_MASTER_ORG_ID]
  );
  if (masterOrg.rows[0]?.id) {
    return masterOrg.rows[0].id;
  }

  const created = await db.query(
    `INSERT INTO organizations (id, name, slug, org_type, terminology_config, is_active, created_via)
     VALUES ($1, 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED', 'navasanganakah', 'ENTERPRISE',
             '{"shakha": "Department", "seva": "Course", "yagya": "Project"}'::jsonb, TRUE, 'SEED')
     ON CONFLICT (id) DO UPDATE SET is_active = TRUE
     RETURNING id`,
    [DEFAULT_MASTER_ORG_ID]
  );
  return created.rows[0]?.id || DEFAULT_MASTER_ORG_ID;
}

/**
 * Resolves active membership for a user. If unassigned, auto-enrolls into Master Org as STUDENT.
 * Always returns a valid UUID orgId (never invalid non-UUID strings).
 */
export async function resolveActiveMembership(
  userId: string,
  lastActiveOrgId: string | null
): Promise<{ orgId: string; role: string; permissions: string[] }> {
  const memberRes = await db.query(
    `SELECT om.org_id, om.role, om.permissions
     FROM organization_members om
     JOIN organizations o ON o.id = om.org_id AND o.is_active = TRUE
     WHERE om.user_id = $1 AND om.is_active = TRUE
     ORDER BY (om.org_id = $2) DESC,
              (om.role = 'OWNER') DESC,
              (om.role = 'ADMIN') DESC,
              (om.role = 'MANAGER') DESC,
              (om.role = 'STAFF') DESC,
              om.joined_at ASC
     LIMIT 1`,
    [userId, lastActiveOrgId]
  );

  const membership = memberRes.rows[0];
  if (membership) {
    return {
      orgId: membership.org_id,
      role: membership.role,
      permissions: membership.permissions || ['lms:read'],
    };
  }

  // Self-healing: auto-enroll orphaned users into the guaranteed master org
  const defaultOrgId = await ensureMasterOrgId();
  await db.query(
    `INSERT INTO organization_members (org_id, user_id, role, permissions)
     VALUES ($1, $2, 'STUDENT', '["lms:read"]'::jsonb)
     ON CONFLICT (org_id, user_id) DO NOTHING`,
    [defaultOrgId, userId]
  ).catch(() => {});

  return {
    orgId: defaultOrgId,
    role: 'STUDENT',
    permissions: ['lms:read'],
  };
}

/**
 * Inserts a new user session with defensive fallback when optional columns are
 * missing (pre-0076 client_id, pre-last_active_at, pre-0087 device columns).
 * A login from a device we have already seen replaces that device's previous
 * session, so the device list never shows duplicates for the same install.
 */
export async function insertUserSession(
  userId: string,
  refreshHash: string,
  expiresAt: Date,
  clientContext?: {
    ipAddress?: string | null;
    userAgent?: string | null;
    deviceId?: string | null;
    deviceName?: string | null;
    platform?: string | null;
  },
  clientId?: string | null
): Promise<string> {
  const ip = clientContext?.ipAddress || null;
  const ua = clientContext?.userAgent || null;
  const deviceId = clientContext?.deviceId || null;

  // One row per device. Best-effort: a failed prune must never block sign-in.
  if (deviceId) {
    await db.query(
      'DELETE FROM user_sessions WHERE user_id = $1 AND device_id = $2',
      [userId, deviceId]
    ).catch(() => {});
  }
  // Tried in order; only a missing optional column moves to the next shape.
  // Each variant pairs its column list with an explicit VALUES clause so a
  // column can never be listed without a value.
  const variants: Array<{ cols: string; values: string; params: Array<string | Date | null> }> = [
    {
      cols: 'user_id, refresh_token_hash, expires_at, ip_address, user_agent, last_active_at, client_id, device_id, device_name, platform',
      values: '($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, $6, $7, $8, $9)',
      params: [userId, refreshHash, expiresAt, ip, ua, clientId || null, deviceId, clientContext?.deviceName || null, clientContext?.platform || null],
    },
    {
      // Pre-0087 database: no device metadata columns.
      cols: 'user_id, refresh_token_hash, expires_at, ip_address, user_agent, last_active_at, client_id',
      values: '($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, $6)',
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

export type RefreshRotation =
  | { action: 'rotated'; newRawToken: string }
  | { action: 'grace'; newRawToken: string }
  | { action: 'reuse' }
  | { action: 'unavailable' };

const ROTATION_GRACE_MS = 60 * 1000;

/**
 * Rotates a session refresh token (audit 2026-12-13, migration 0076).
 * - presented == current hash: rotate (previous := current), return new raw.
 * - presented == previous hash within the grace window (concurrent tabs
 *   racing the same refresh): rotate again and return the fresh token so
 *   both tabs converge instead of logging the user out.
 * - presented == previous hash after the grace window: REUSE — the caller
 *   must revoke the whole session (a rotated-out token being replayed is
 *   the theft signal).
 * - Columns missing (pre-0076 DB / mock): degrade to 'unavailable' and the
 *   caller keeps presenting the same token (previous behaviour).
 */
export async function rotateSessionRefreshToken(
  session: { id: string; refresh_token_hash: string; previous_refresh_token_hash?: string | null; refresh_rotated_at?: string | Date | null },
  presentedHash: string,
  generateRawToken: () => string,
  hashToken: (raw: string) => string
): Promise<RefreshRotation> {
  const isCurrent = presentedHash === session.refresh_token_hash;
  const isPrevious = Boolean(session.previous_refresh_token_hash) && presentedHash === session.previous_refresh_token_hash;
  if (!isCurrent && !isPrevious) return { action: 'reuse' };
  if (isPrevious) {
    const rotatedAt = session.refresh_rotated_at ? new Date(session.refresh_rotated_at).getTime() : 0;
    if (!rotatedAt || Date.now() - rotatedAt > ROTATION_GRACE_MS) return { action: 'reuse' };
  }
  const newRawToken = generateRawToken();
  const newHash = hashToken(newRawToken);
  try {
    const res = await db.query(
      `UPDATE user_sessions
       SET previous_refresh_token_hash = refresh_token_hash,
           refresh_token_hash = $2,
           refresh_rotated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND refresh_token_hash = $3`,
      [session.id, newHash, session.refresh_token_hash]
    );
    if (res.rowCount === 0) return { action: 'reuse' };
    return { action: isCurrent ? 'rotated' : 'grace', newRawToken };
  } catch (err: any) {
    if (err?.message?.includes('previous_refresh_token_hash') || err?.message?.includes('refresh_rotated_at')) {
      return { action: 'unavailable' };
    }
    throw err;
  }
}

/**
 * Updates session activity timestamp with defensive fallback.
 * `absoluteDeadlineMs` (created_at + absolute ceiling) caps the new expiry so a
 * touch can never advertise life beyond the session's hard ceiling.
 */
export async function touchUserSession(sessionId: string, absoluteDeadlineMs?: number): Promise<void> {
  // Computed in JS (not SQL INTERVAL) so the policy lives in one place and the
  // mock SQL store used by tests keeps working unchanged.
  const now = Date.now();
  const slidingExpiry = now + sessionPolicy.refreshMs;
  const nextExpiry = new Date(
    typeof absoluteDeadlineMs === 'number' && Number.isFinite(absoluteDeadlineMs)
      ? Math.min(slidingExpiry, absoluteDeadlineMs)
      : slidingExpiry
  );
  try {
    await db.query(
      `UPDATE user_sessions
       SET last_active_at = CURRENT_TIMESTAMP,
           expires_at = $2
       WHERE id = $1`,
      [sessionId, nextExpiry]
    );
  } catch (err: any) {
    if (err?.message?.includes('last_active_at')) {
      await db.query(
        `UPDATE user_sessions SET expires_at = $2 WHERE id = $1`,
        [sessionId, nextExpiry]
      ).catch(() => {});
      return;
    }
    throw err;
  }
}
