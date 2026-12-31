/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Multi-Org SaaS Core Service
 * Self-service organization registration, membership listing and
 * verified active-org switching (the ONLY org-switch path).
 */

import { CryptoEngine } from '../../core/security/crypto';
import { registerAtomically } from './registration-transaction';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { originForTestAwareness } from '../system/org-hygiene';
import { EmailVerificationService } from './email-verification.service';

export interface RegisterOrgInput {
  name: string;
  orgType?: string;
  ownerEmail: string;
  ownerName: string;
  ownerPassword: string;
  ownerPhone?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface MembershipRow {
  orgId: string;
  orgName: string;
  orgType: string;
  role: string;
  verificationStatus: string;
  isActiveOrg: boolean;
  joinedAt: string;
}

export class MultiOrgService {
  /**
   * Self-service organization registration. Creates the org (PENDING),
   * its OWNER account, workspace and membership in one flow.
   */
  public static async registerOrganization(input: RegisterOrgInput) {
    const emailNorm = input.ownerEmail.toLowerCase().trim();
    const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
    const orgType = input.orgType || 'SCHOOL';

    const existingOrg = await db.query('SELECT id FROM organizations WHERE slug = $1', [slug]);
    if (existingOrg.rows.length > 0) {
      throw new Error('An organization with this slug already exists');
    }
    const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (existingUser.rows.length > 0) {
      throw new Error('A user with this email already exists');
    }

    const passwordHash = await CryptoEngine.hashPassword(input.ownerPassword);
    const { userId, orgId } = await registerAtomically(async query => {
      const orgRes = await query(
        `INSERT INTO organizations (name, slug, org_type, verification_status, contact_email, contact_phone, is_active, created_via)
         VALUES ($1, $2, $3, 'PENDING', $4, $5, TRUE, $6) RETURNING id, name, slug`,
        [input.name, slug, orgType, input.contactEmail || null, input.contactPhone || null, originForTestAwareness('SELF_SERVICE')]
      );
      const orgId = orgRes.rows[0].id;

      await query(
        `INSERT INTO workspaces (org_id, name, slug)
         VALUES ($1, $2, $3)
         ON CONFLICT (org_id, slug) DO NOTHING`,
        [orgId, `${input.name} Workspace`, `${slug}-workspace`]
      );

      const userRes = await query(
        `INSERT INTO users (email, phone, password_hash, full_name, is_verified, last_active_org_id)
         VALUES ($1, $2, $3, $4, FALSE, $5) RETURNING id, email`,
        [emailNorm, input.ownerPhone || null, passwordHash, input.ownerName, orgId]
      );
      const userId = userRes.rows[0].id;

      await query(
        `INSERT INTO organization_members (org_id, user_id, role, permissions)
         VALUES ($1, $2, 'OWNER', '["*"]'::jsonb)
         ON CONFLICT (org_id, user_id) DO UPDATE SET role = 'OWNER'`,
        [orgId, userId]
      );
      return { userId, orgId };
    });

    // The owner account is real but unproven: no session is issued and no token
    // is returned until the emailed code confirms the address.
    const verification = await EmailVerificationService.request(emailNorm);

    return {
      user: { id: userId, email: emailNorm, fullName: input.ownerName, orgId, role: 'OWNER' },
      organization: {
        orgId,
        name: input.name,
        slug,
        orgType,
        verificationStatus: 'PENDING',
        message: 'Organization created. Verification is pending — public marketplace listing unlocks after superadmin verification.',
      },
      requiresEmailVerification: true,
      expiresIn: verification.expiresIn,
      devOtp: verification.devOtp,
    };
  }

  /**
   * ENTERPRISE IDENTITY MODEL — org creation for an EXISTING logged-in user.
   * The user account already exists (identity first); we only create the new
   * organization and grant the caller an OWNER membership. The account itself
   * is never recreated — an account may own many organizations.
   */
  public static async createOrgForUser(
    userId: string,
    input: { name: string; orgType?: string; contactEmail?: string; contactPhone?: string },
    sessionId?: string
  ) {
    const userRes = await db.query('SELECT id, email, is_superadmin FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0) {
      throw new Error('User not found');
    }
    const user = userRes.rows[0];
    const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
    const orgType = input.orgType || 'SCHOOL';

    const existingOrg = await db.query('SELECT id FROM organizations WHERE slug = $1', [slug]);
    if (existingOrg.rows.length > 0) {
      throw new Error('An organization with this slug already exists');
    }

    // Create organization (PENDING verification — SaaS lifecycle).
    const orgRes = await db.query(
      `INSERT INTO organizations (name, slug, org_type, verification_status, contact_email, contact_phone, is_active, created_via)
       VALUES ($1, $2, $3, 'PENDING', $4, $5, TRUE, $6) RETURNING id, name, slug`,
      [input.name, slug, orgType, input.contactEmail || null, input.contactPhone || null, originForTestAwareness('SELF_SERVICE')]
    );
    const orgId = orgRes.rows[0].id;

    await db.query(
      `INSERT INTO workspaces (org_id, name, slug)
       VALUES ($1, $2, $3)
       ON CONFLICT (org_id, slug) DO NOTHING`,
      [orgId, `${input.name} Workspace`, `${slug}-workspace`]
    );

    // Grant OWNER membership to the existing account.
    await db.query(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, 'OWNER', '["*"]'::jsonb)
       ON CONFLICT (org_id, user_id) DO UPDATE SET role = 'OWNER'`,
      [orgId, userId]
    );

    // Switch the user's active org to the newly created one.
    await db.query('UPDATE users SET last_active_org_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [
      orgId,
      userId,
    ]);

    const accessToken = CryptoEngine.signAccessToken({
      userId,
      email: user.email,
      sessionId,
      orgId,
      role: 'OWNER',
      permissions: ['*'],
      isSuperAdmin: Boolean(user.is_superadmin),
    });

    return {
      user: { id: userId, email: user.email, orgId, role: 'OWNER' },
      organization: {
        orgId,
        name: input.name,
        slug,
        orgType,
        verificationStatus: 'PENDING',
        message: 'Organization created. Verification is pending — public marketplace listing unlocks after superadmin verification.',
      },
      tokens: { accessToken, expiresIn: env.JWT_ACCESS_EXPIRES_IN },
    };
  }

  /** Lists every active membership of a user with the active-org flag. */
  public static async listMemberships(userId: string, activeOrgId: string | null): Promise<MembershipRow[]> {
    const res = await db.query(
      `SELECT om.org_id, o.name AS org_name, o.org_type, o.verification_status,
              om.role, om.joined_at, om.is_active
       FROM organization_members om
       JOIN organizations o ON o.id = om.org_id
       WHERE om.user_id = $1 AND om.is_active = TRUE
       ORDER BY om.joined_at ASC`,
      [userId]
    );
    return res.rows.map((m: any) => ({
      orgId: m.org_id,
      orgName: m.org_name,
      orgType: m.org_type,
      role: m.role,
      verificationStatus: m.verification_status || 'PENDING',
      isActiveOrg: activeOrgId ? m.org_id === activeOrgId : false,
      joinedAt: m.joined_at,
    }));
  }
}
