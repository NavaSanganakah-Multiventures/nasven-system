/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Private vault access policy (read and delete share one rule).
 *
 * A private file may be opened or deleted only by:
 *  - a DB-verified superadmin (the JWT claim alone is never enough),
 *  - the uploader/owner of the record, inside the record's own organization,
 *  - an OWNER or ADMIN of the record's organization.
 * Any other member of the same organization is refused, and so is every user
 * of another organization. A record with no `uploaded_by` has no owner, so it
 * is reachable only by OWNER/ADMIN/superadmin (never org-wide).
 */

import { verifySuperAdminDb } from '../../core/security/superadmin';

export async function canAccessPrivateRecord(user: any, record: any): Promise<boolean> {
  if (!user?.userId) return false;
  if (user.isSuperAdmin === true && (await verifySuperAdminDb(user.userId))) return true;

  const sameOrg = Boolean(user.orgId && record?.org_id && user.orgId === record.org_id);
  if (!sameOrg) return false;

  const isPrivilegedOrgRole = user.role === 'OWNER' || user.role === 'ADMIN';
  const isOwner = Boolean(record.uploaded_by && record.uploaded_by === user.userId);
  return isPrivilegedOrgRole || isOwner;
}
