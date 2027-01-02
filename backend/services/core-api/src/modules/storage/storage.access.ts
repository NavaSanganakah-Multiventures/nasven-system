/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Private vault access policy (read and delete share one rule).
 *
 * A private file may be opened or deleted only by:
 *  - a DB-verified superadmin (the JWT claim alone is never enough),
 *  - the uploader/owner of the record, inside the record's own organization,
 *  - an OWNER or ADMIN of the record's organization (role re-checked against
 *    `organization_members`, because a JWT role outlives a demotion/removal).
 * Any other member of the same organization is refused, and so is every user
 * of another organization. A record with no `uploaded_by` has no owner, so it
 * is reachable only by OWNER/ADMIN/superadmin (never org-wide).
 */

import { db } from '../../core/db/pool';
import { verifySuperAdminDb } from '../../core/security/superadmin';

/** DB-verified OWNER/ADMIN of the org. Any DB failure fails closed. */
async function verifyOrgPrivilegedRoleDb(userId: string, orgId: string): Promise<boolean> {
  try {
    const res = await db.query<{ role: string }>(
      'SELECT role FROM organization_members WHERE user_id = $1 AND org_id = $2 AND is_active = TRUE LIMIT 1',
      [userId, orgId]
    );
    const role = res.rows[0]?.role;
    return role === 'OWNER' || role === 'ADMIN';
  } catch {
    return false;
  }
}

export async function canAccessPrivateRecord(user: any, record: any): Promise<boolean> {
  if (!user?.userId) return false;
  if (user.isSuperAdmin === true && (await verifySuperAdminDb(user.userId))) return true;

  const sameOrg = Boolean(user.orgId && record?.org_id && user.orgId === record.org_id);
  if (!sameOrg) return false;

  const isOwner = Boolean(record.uploaded_by && record.uploaded_by === user.userId);
  if (isOwner) return true;

  // The JWT role only nominates a candidate; the DB decides.
  if (user.role !== 'OWNER' && user.role !== 'ADMIN') return false;
  return verifyOrgPrivilegedRoleDb(user.userId, record.org_id);
}
