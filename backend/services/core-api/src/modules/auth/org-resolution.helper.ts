/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization & Session Defensive Resolution Helper
 * Guarantees valid UUID master org resolution and last_active_at backward compatibility.
 * Rule 12 compliant: Sub-250 lines modular service helper.
 */

import { db } from '../../core/db/pool';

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
 * Inserts a new user session with defensive fallback if last_active_at column is missing.
 */
export async function insertUserSession(
  userId: string,
  refreshHash: string,
  expiresAt: Date,
  clientContext?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<string> {
  try {
    const res = await db.query(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at, ip_address, user_agent, last_active_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP) RETURNING id`,
      [userId, refreshHash, expiresAt, clientContext?.ipAddress || null, clientContext?.userAgent || null]
    );
    return res.rows[0].id;
  } catch (err: any) {
    if (err?.message?.includes('last_active_at')) {
      const fallback = await db.query(
        `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at, ip_address, user_agent)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [userId, refreshHash, expiresAt, clientContext?.ipAddress || null, clientContext?.userAgent || null]
      );
      return fallback.rows[0].id;
    }
    throw err;
  }
}

/**
 * Updates session activity timestamp with defensive fallback.
 */
export async function touchUserSession(sessionId: string): Promise<void> {
  try {
    await db.query(
      `UPDATE user_sessions
       SET last_active_at = CURRENT_TIMESTAMP,
           expires_at = CURRENT_TIMESTAMP + INTERVAL '2 hours'
       WHERE id = $1`,
      [sessionId]
    );
  } catch (err: any) {
    if (err?.message?.includes('last_active_at')) {
      await db.query(
        `UPDATE user_sessions SET expires_at = CURRENT_TIMESTAMP + INTERVAL '2 hours' WHERE id = $1`,
        [sessionId]
      ).catch(() => {});
      return;
    }
    throw err;
  }
}
