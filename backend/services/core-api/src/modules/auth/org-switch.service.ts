/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Org Switching Service
 * Verified active-org switching — the ONLY org-switch path (security).
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';

export class OrgSwitchService {
  public static async switchOrg(userId: string, requestedOrgId: string, sessionId?: string) {
    const userRes = await db.query('SELECT email, is_superadmin FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0) {
      throw new Error('User not found');
    }
    const user = userRes.rows[0];

    // Superadmins may inspect any organization; regular users must be members.
    if (!user.is_superadmin) {
      const memRes = await db.query(
        `SELECT org_id, role, permissions FROM organization_members
         WHERE user_id = $1 AND org_id = $2 AND is_active = TRUE LIMIT 1`,
        [userId, requestedOrgId]
      );
      if (memRes.rows.length === 0) {
        throw new Error('You are not an active member of this organization');
      }
      const membership = memRes.rows[0];
      await db.query('UPDATE users SET last_active_org_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [
        requestedOrgId,
        userId,
      ]);
      const accessToken = CryptoEngine.signAccessToken({
        userId,
        email: user.email,
        sessionId,
        orgId: requestedOrgId,
        role: membership.role,
        permissions: membership.permissions || [],
        isSuperAdmin: false,
      });
      return {
        accessToken,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN,
        activeOrgId: requestedOrgId,
        role: membership.role,
      };
    }

    // Superadmin: verify the org exists, then issue an OWNER-scoped token.
    const orgRes = await db.query('SELECT id FROM organizations WHERE id = $1', [requestedOrgId]);
    if (orgRes.rows.length === 0) {
      throw new Error('Organization not found');
    }
    const accessToken = CryptoEngine.signAccessToken({
      userId,
      email: user.email,
      sessionId,
      orgId: requestedOrgId,
      role: 'OWNER',
      permissions: ['*'],
      isSuperAdmin: true,
    });
    return {
      accessToken,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      activeOrgId: requestedOrgId,
      role: 'OWNER',
    };
  }
}