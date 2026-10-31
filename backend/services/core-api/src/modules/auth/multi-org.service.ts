/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Multi-Org SaaS Core Service
 * Self-service organization registration, membership listing and
 * verified active-org switching (the ONLY org-switch path).
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';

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

    const orgRes = await db.query(
      `INSERT INTO organizations (name, slug, org_type, verification_status, contact_email, contact_phone, is_active)
       VALUES ($1, $2, $3, 'PENDING', $4, $5, TRUE) RETURNING id, name, slug`,
      [input.name, slug, orgType, input.contactEmail || null, input.contactPhone || null]
    );
    const orgId = orgRes.rows[0].id;

    await db.query(
      `INSERT INTO workspaces (org_id, name, slug)
       VALUES ($1, $2, $3)
       ON CONFLICT (org_id, slug) DO NOTHING`,
      [orgId, `${input.name} Workspace`, `${slug}-workspace`]
    );

    const passwordHash = await CryptoEngine.hashPassword(input.ownerPassword);
    const userRes = await db.query(
      `INSERT INTO users (email, phone, password_hash, full_name, is_verified, last_active_org_id)
       VALUES ($1, $2, $3, $4, TRUE, $5) RETURNING id, email`,
      [emailNorm, input.ownerPhone || null, passwordHash, input.ownerName, orgId]
    );
    const userId = userRes.rows[0].id;

    await db.query(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, 'OWNER', '["*"]'::jsonb)
       ON CONFLICT (org_id, user_id) DO UPDATE SET role = 'OWNER'`,
      [orgId, userId]
    );

    const accessToken = CryptoEngine.signAccessToken({
      userId,
      email: emailNorm,
      orgId,
      role: 'OWNER',
      permissions: ['*'],
    });

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    await db.query(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '30 days')`,
      [userId, refreshHash]
    );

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
      tokens: { accessToken, refreshToken: rawRefreshToken, expiresIn: '15m' },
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

  /**
   * Verified org switch — the ONLY way a user changes their active org.
   * Rejects switching to orgs the user is not an active member of.
   */
  public static async switchOrg(userId: string, requestedOrgId: string) {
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
        orgId: requestedOrgId,
        role: membership.role,
        permissions: membership.permissions || [],
        isSuperAdmin: false,
      });
      return {
        accessToken,
        expiresIn: '15m',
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
      orgId: requestedOrgId,
      role: 'OWNER',
      permissions: ['*'],
      isSuperAdmin: true,
    });
    return {
      accessToken,
      expiresIn: '15m',
      activeOrgId: requestedOrgId,
      role: 'OWNER',
    };
  }
}