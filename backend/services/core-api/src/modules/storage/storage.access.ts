/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Private vault access policy (read and delete share one rule).
 *
 * A private file may be opened or deleted only by:
 *  - a DB-verified superadmin (the JWT claim alone is never enough),
 *  - the uploader/owner of the record while still an ACTIVE member of the
 *    record's organization (checked in `organization_members`, not the JWT),
 *  - an ACTIVE OWNER or ADMIN of the record's organization (same DB check).
 * Any other member of the same organization is refused, and so is every user
 * of another organization. A record with no `uploaded_by` has no owner, so it
 * is reachable only by OWNER/ADMIN/superadmin (never org-wide).
 */

import { db } from '../../core/db/pool';
import { verifySuperAdminDb } from '../../core/security/superadmin';

/** DB-verified active role in the org, or null (removed, deactivated, never a member, DB failure). */
async function activeOrgRoleDb(userId: string, orgId: string): Promise<string | null> {
  try {
    const res = await db.query<{ role: string }>(
      'SELECT role FROM organization_members WHERE user_id = $1 AND org_id = $2 AND is_active = TRUE LIMIT 1',
      [userId, orgId]
    );
    return res.rows[0]?.role ?? null;
  } catch {
    return null;
  }
}

export async function canAccessPrivateRecord(user: any, record: any): Promise<boolean> {
  if (!user?.userId) return false;
  if (user.isSuperAdmin === true && (await verifySuperAdminDb(user.userId))) return true;
  if (!record?.org_id) return false;

  // Membership and role come from the DB, not the JWT: a token outlives a
  // removal, a demotion, and a multi-org user's token names only one org.
  const role = await activeOrgRoleDb(user.userId, record.org_id);
  if (!role) return false;
  if (record.uploaded_by && record.uploaded_by === user.userId) return true;
  return role === 'OWNER' || role === 'ADMIN';
}
