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

// Session persistence lives in its own module (Rule 12); re-exported so
// existing imports keep working.
export { insertUserSession } from './session-store';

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
  let snapshot = session;
  // Bounded CAS loop: if a concurrent tab rotated first, our UPDATE matches
  // 0 rows. Instead of condemning the legit session as "reuse", re-read the
  // row and retry — the presented token will usually match the fresh
  // previous hash inside its grace window (concurrent-tab race).
  for (let attempt = 0; attempt < 3; attempt++) {
    const isCurrent = presentedHash === snapshot.refresh_token_hash;
    const isPrevious = Boolean(snapshot.previous_refresh_token_hash) && presentedHash === snapshot.previous_refresh_token_hash;
    if (!isCurrent && !isPrevious) return { action: 'reuse' };
    if (isPrevious) {
      const rotatedAt = snapshot.refresh_rotated_at ? new Date(snapshot.refresh_rotated_at).getTime() : 0;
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
        [snapshot.id, newHash, snapshot.refresh_token_hash]
      );
      if (res.rowCount === 1) return { action: isCurrent ? 'rotated' : 'grace', newRawToken };
      const fresh = await db.query(
        'SELECT id, refresh_token_hash, previous_refresh_token_hash, refresh_rotated_at FROM user_sessions WHERE id = $1',
        [snapshot.id]
      );
      if (!fresh.rows[0]) return { action: 'reuse' };
      snapshot = fresh.rows[0];
    } catch (err: any) {
      if (err?.message?.includes('previous_refresh_token_hash') || err?.message?.includes('refresh_rotated_at')) {
        return { action: 'unavailable' };
      }
      throw err;
    }
  }
  // Final convergence attempt on a freshly re-read row: only mint when the
  // presented credential is still live against THAT row, and guard the
  // UPDATE with its current hash (CAS). A token rotated out twice fails
  // the liveness check and is reuse, never silently re-minted.
  const freshFinal = await db.query(
    'SELECT id, refresh_token_hash, previous_refresh_token_hash, refresh_rotated_at FROM user_sessions WHERE id = $1',
    [snapshot.id]
  );
  const live = freshFinal.rows[0];
  if (!live) return { action: 'reuse' };
  const presentedIsLive =
    presentedHash === live.refresh_token_hash ||
    (Boolean(live.previous_refresh_token_hash) &&
      presentedHash === live.previous_refresh_token_hash &&
      Boolean(live.refresh_rotated_at) &&
      Date.now() - new Date(live.refresh_rotated_at).getTime() <= ROTATION_GRACE_MS);
  if (!presentedIsLive) return { action: 'reuse' };
  const finalRawToken = generateRawToken();
  try {
    const fin = await db.query(
      `UPDATE user_sessions
       SET previous_refresh_token_hash = refresh_token_hash,
           refresh_token_hash = $2,
           refresh_rotated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND refresh_token_hash = $3`,
      [live.id, hashToken(finalRawToken), live.refresh_token_hash]
    );
    return fin.rowCount === 1 ? { action: 'grace', newRawToken: finalRawToken } : { action: 'reuse' };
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
