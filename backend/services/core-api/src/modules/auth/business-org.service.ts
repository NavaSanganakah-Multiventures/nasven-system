/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Business Organization Onboarding & Auto-Provisioning Service
 * Grants any authenticated user (including students) instant 1-click
 * personal business workspace ownership for Books, CRM & Invoicing.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { originForTestAwareness } from '../system/org-hygiene';

export interface EnsureBusinessOrgResult {
  isNew: boolean;
  orgId: string;
  orgName: string;
  role: string;
  accessToken: string;
  expiresIn: string;
}

export class BusinessOrgService {
  /**
   * Ensures an authenticated user has an active business organization where they
   * have OWNER/ADMIN privileges. If they already own one, it activates it and
   * issues a fresh token. If not, it auto-provisions a personal business workspace.
   */
  public static async ensureBusinessOrg(
    userId: string,
    requestedName?: string,
    sessionId?: string
  ): Promise<EnsureBusinessOrgResult> {
    const userRes = await db.query(
      'SELECT id, email, full_name, is_superadmin FROM users WHERE id = $1',
      [userId]
    );

    if (userRes.rows.length === 0) {
      throw new Error('User not found');
    }
    const user = userRes.rows[0];

    // 1. Check for existing active business organization ownership
    const existingBizRes = await db.query(
      `SELECT om.org_id, o.name AS org_name, om.role, om.permissions
       FROM organization_members om
       JOIN organizations o ON o.id = om.org_id AND o.is_active = TRUE
       WHERE om.user_id = $1
         AND om.is_active = TRUE
         AND om.role IN ('OWNER', 'ADMIN')
         AND o.org_type IN ('BUSINESS', 'ENTERPRISE')
       ORDER BY (om.role = 'OWNER') DESC, om.joined_at ASC
       LIMIT 1`,
      [userId]
    );

    if (existingBizRes.rows.length > 0) {
      const biz = existingBizRes.rows[0];
      await db.query(
        'UPDATE users SET last_active_org_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [biz.org_id, userId]
      );

      const accessToken = CryptoEngine.signAccessToken({
        userId: user.id,
        email: user.email,
        sessionId,
        orgId: biz.org_id,
        role: biz.role,
        permissions: biz.permissions || ['*'],
        isSuperAdmin: Boolean(user.is_superadmin),
      });

      return {
        isNew: false,
        orgId: biz.org_id,
        orgName: biz.org_name,
        role: biz.role,
        accessToken,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      };
    }

    // 2. Auto-provision a new personal business workspace
    const orgName = requestedName?.trim() || `${user.full_name || 'My'} Business`;
    const slugBase = orgName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 30);
    const orgSlug = `${slugBase || 'biz'}-${Date.now().toString(36)}`;

    const orgRes = await db.query(
      `INSERT INTO organizations (name, slug, org_type, verification_status, is_active, created_via)
       VALUES ($1, $2, 'BUSINESS', 'PENDING', TRUE, $3)
       RETURNING id, name, slug`,
      [orgName, orgSlug, originForTestAwareness('SELF_SERVICE')]
    );
    const orgId = orgRes.rows[0].id;

    // Create default workspace
    await db.query(
      `INSERT INTO workspaces (org_id, name, slug)
       VALUES ($1, $2, $3)
       ON CONFLICT (org_id, slug) DO NOTHING`,
      [orgId, `${orgName} Workspace`, `${orgSlug}-workspace`]
    );

    // Grant OWNER role to user
    await db.query(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, 'OWNER', '["*"]'::jsonb)
       ON CONFLICT (org_id, user_id) DO UPDATE SET role = 'OWNER'`,
      [orgId, userId]
    );

    // Update user active org
    await db.query(
      'UPDATE users SET last_active_org_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [orgId, userId]
    );

    const accessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      sessionId,
      orgId,
      role: 'OWNER',
      permissions: ['*'],
      isSuperAdmin: Boolean(user.is_superadmin),
    });

    return {
      isNew: true,
      orgId,
      orgName,
      role: 'OWNER',
      accessToken,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    };
  }
}

