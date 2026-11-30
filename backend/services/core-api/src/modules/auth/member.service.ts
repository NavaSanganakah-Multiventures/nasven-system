/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Member Management Service
 * List, add (with login password) and remove org members.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { InstitutionalPolicyService } from './institutional-policy.service';

export class MemberService {
  public static async listOrgMembers(orgId: string) {
    const res = await db.query(
      `SELECT u.id, u.email, u.full_name, u.phone, om.role, om.joined_at
       FROM organization_members om
       JOIN users u ON om.user_id = u.id
       WHERE om.org_id = $1
       ORDER BY om.joined_at DESC`,
      [orgId]
    );
    return res.rows;
  }

  public static async addOrgMember(
    orgId: string,
    email: string,
    fullName: string,
    role: string,
    password?: string
  ) {
    const orgCheck = await db.query('SELECT id FROM organizations WHERE id = $1', [orgId]);
    if (orgCheck.rows.length === 0) {
      throw new Error(`Organization ${orgId} not found`);
    }

    const emailNorm = email.toLowerCase().trim();
    let userId: string;

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (existing.rows.length > 0) {
      userId = existing.rows[0].id;
      // Optional password update lets the admin set/reset a member's password
      // so the member can log in directly (no third-party invite emails).
      if (password && password.trim().length >= 8) {
        const passwordHash = await CryptoEngine.hashPassword(password);
        await db.query('UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [
          passwordHash,
          userId,
        ]);
      }
    } else {
      const passwordHash = await CryptoEngine.hashPassword(
        password && password.trim().length >= 8 ? password : CryptoEngine.generateSecureToken(16)
      );
      const newUser = await db.query(
        `INSERT INTO users (email, password_hash, full_name, is_verified)
         VALUES ($1, $2, $3, TRUE) RETURNING id`,
        [emailNorm, passwordHash, fullName]
      );
      userId = newUser.rows[0].id;
    }

    if (role === 'STUDENT') {
      const eligibility = await InstitutionalPolicyService.checkEnrollmentEligibility(userId, orgId);
      if (!eligibility.allowed) {
        throw new Error(eligibility.reason || 'Institutional enrollment limit reached');
      }
    }

    await db.query(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, $3, '[]'::jsonb)
       ON CONFLICT (org_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
      [orgId, userId, role]
    );

    return { userId, email: emailNorm, fullName, role };
  }

  public static async removeOrgMember(orgId: string, userId: string) {
    const res = await db.query(
      `DELETE FROM organization_members WHERE org_id = $1 AND user_id = $2 RETURNING user_id`,
      [orgId, userId]
    );
    return res.rows.length > 0;
  }
}