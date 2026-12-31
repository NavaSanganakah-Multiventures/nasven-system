/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant (Organization) Creation Service
 * Creates a school/gurukul/business organization with its OWNER account,
 * workspace and membership in one atomic flow. Superadmin-only entry.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { registerAtomically } from '../auth/registration-transaction';
import { db } from '../../core/db/pool';
import { originForTestAwareness } from './org-hygiene';

export interface CreateTenantInput {
  name: string;
  orgType?: string;
  slug?: string;
  ownerEmail: string;
  ownerName: string;
  ownerPassword: string;
  ownerPhone?: string;
}

export class TenantService {
  public static async createOrganization(input: CreateTenantInput) {
    const emailNorm = input.ownerEmail.toLowerCase().trim();
    const slug =
      input.slug ||
      `${input.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
    const orgType = input.orgType || 'SCHOOL';

    // 1. Guard: organization slug must be unique
    const existingOrg = await db.query('SELECT id FROM organizations WHERE slug = $1', [slug]);
    if (existingOrg.rows.length > 0) {
      throw new Error('An organization with this slug already exists');
    }

    // 2. Guard: owner email must be unique
    const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (existingUser.rows.length > 0) {
      throw new Error('A user with this owner email already exists');
    }

    const passwordHash = await CryptoEngine.hashPassword(input.ownerPassword);
    const { userId, orgId } = await registerAtomically(async query => {
      // 3. Create organization — superadmin-created orgs are pre-verified.
      const orgRes = await query(
        `INSERT INTO organizations (name, slug, org_type, verification_status, is_active, created_via)
         VALUES ($1, $2, $3, 'VERIFIED', TRUE, $4) RETURNING id, name, slug`,
        [input.name, slug, orgType, originForTestAwareness('ADMIN')]
      );
      const orgId = orgRes.rows[0].id;

      // 4. Create workspace for the organization
      await query(
        `INSERT INTO workspaces (org_id, name, slug)
         VALUES ($1, $2, $3)
         ON CONFLICT (org_id, slug) DO NOTHING`,
        [orgId, `${input.name} Workspace`, `${slug}-workspace`]
      );

      // 5. Create the OWNER user with a real usable password
      const userRes = await query(
        `INSERT INTO users (email, phone, password_hash, full_name, is_verified)
         VALUES ($1, $2, $3, $4, TRUE) RETURNING id, email`,
        [emailNorm, input.ownerPhone || null, passwordHash, input.ownerName]
      );
      const userId = userRes.rows[0].id;

      // 6. Grant OWNER membership in the new organization
      await query(
        `INSERT INTO organization_members (org_id, user_id, role, permissions)
         VALUES ($1, $2, 'OWNER', '["*"]'::jsonb)
         ON CONFLICT (org_id, user_id) DO UPDATE SET role = 'OWNER'`,
        [orgId, userId]
      );
      return { userId, orgId };
    });

    return {
      orgId,
      orgName: input.name,
      slug,
      orgType,
      owner: { userId, email: emailNorm, fullName: input.ownerName, role: 'OWNER' },
    };
  }
}