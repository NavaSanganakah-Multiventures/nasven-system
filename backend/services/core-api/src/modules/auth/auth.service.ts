/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Service (Live PostgreSQL 17 Direct Engine)
 * 100% In-House Bcrypt, JWT, Multi-Tenant Session Management & Universal SSO
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { TwoFactorService } from './two-factor.service';
import { MultiOrgService } from './multi-org.service';

const ORGLESS_STUDENT_NAMESPACE = 'global_student';
const ORGLESS_STUDENT_ROLE = 'STUDENT';
const ORGLESS_STUDENT_PERMISSIONS = ['lms:read'];

function orglessStudentNamespace(userId: string): string {
  return `${ORGLESS_STUDENT_NAMESPACE}_${userId}`;
}

async function resolveActiveMembership(
  userId: string,
  lastActiveOrgId: string | null
): Promise<{ orgId: string; role: string; permissions: string[] }> {
  const memberRes = await db.query(
    `SELECT om.org_id, om.role, om.permissions
     FROM organization_members om
     JOIN organizations o ON o.id = om.org_id AND o.is_active = TRUE
     WHERE om.user_id = $1 AND om.is_active = TRUE
     ORDER BY (om.org_id = $2) DESC, om.joined_at ASC LIMIT 1`,
    [userId, lastActiveOrgId]
  );
  const membership = memberRes.rows[0];
  return {
    orgId: membership?.org_id || orglessStudentNamespace(userId),
    role: membership?.role || ORGLESS_STUDENT_ROLE,
    permissions: membership?.permissions || ORGLESS_STUDENT_PERMISSIONS,
  };
}

export class AuthService {
  public static async register(params: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    orgName?: string;
  }) {
    const emailNorm = params.email.toLowerCase().trim();
    const passwordHash = await CryptoEngine.hashPassword(params.password);
    const orgName = params.orgName || 'Default Workspace';
    const orgSlug = `${orgName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;

    try {
      const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
      if (existingUser.rows.length > 0) {
        throw new Error('User already exists with this email');
      }

      const orgRes = await db.query(
        `INSERT INTO organizations (name, slug, org_type)
         VALUES ($1, $2, 'BUSINESS') RETURNING id, name`,
        [orgName, orgSlug]
      );
      const orgId = orgRes.rows[0].id;

      const userRes = await db.query(
        `INSERT INTO users (email, phone, password_hash, full_name, is_verified)
         VALUES ($1, $2, $3, $4, TRUE) RETURNING id, email, full_name`,
        [emailNorm, params.phone || null, passwordHash, params.fullName]
      );
      const userId = userRes.rows[0].id;

      await db.query(
        `INSERT INTO organization_members (org_id, user_id, role, permissions)
         VALUES ($1, $2, 'OWNER', '["*"]'::jsonb)`,
        [orgId, userId]
      );

      // Provision Astrology Profile & API key for universal single sign-on
      try {
        await db.query(
          `INSERT INTO astrology_users (id, name, email, password_hash, plan_type)
           VALUES ($1, $2, $3, $4, 'free')
           ON CONFLICT (id) DO NOTHING
           ON CONFLICT (email) DO UPDATE SET id = EXCLUDED.id`,
          [userId, params.fullName, emailNorm, passwordHash]
        );
        const astroApiKey = 'sk_live_' + CryptoEngine.generateSecureToken(24);
        await db.query(
          `INSERT INTO astrology_api_keys (user_id, api_key, status)
           VALUES ($1, $2, 'active') ON CONFLICT DO NOTHING`,
          [userId, astroApiKey]
        );
      } catch {
        // Non-blocking
      }

      const accessToken = CryptoEngine.signAccessToken({
        userId,
        email: emailNorm,
        orgId,
        role: 'OWNER',
        permissions: ['*'],
      });

      const rawRefreshToken = CryptoEngine.generateSecureToken(32);
      const refreshHash = CryptoEngine.sha256(rawRefreshToken);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      await db.query(
        `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [userId, refreshHash, expiresAt]
      );

      return {
        user: { id: userId, email: emailNorm, fullName: params.fullName, orgId, role: 'OWNER' },
        tokens: { accessToken, refreshToken: rawRefreshToken, expiresIn: '15m' },
      };
    } catch (err: any) {
      throw new Error(`Registration failed: ${err.message}`);
    }
  }

  public static async login(email: string, pass: string) {
    const emailNorm = email.toLowerCase().trim();
    const userRes = await db.query('SELECT * FROM users WHERE email = $1', [emailNorm]);
    let user = userRes.rows[0];

    // JIT-provision from astrology_users if not found in core users
    if (!user) {
      const astroRes = await db.query('SELECT * FROM astrology_users WHERE email = $1', [emailNorm]);
      const astroUser = astroRes.rows[0];
      if (astroUser && (await CryptoEngine.comparePassword(pass, astroUser.password_hash))) {
        const createdUser = await db.query(
          `INSERT INTO users (id, email, password_hash, full_name, is_verified)
           VALUES ($1, $2, $3, $4, TRUE) RETURNING *`,
          [astroUser.id, emailNorm, astroUser.password_hash, astroUser.name]
        );
        user = createdUser.rows[0];
        const masterOrg = await db.query(
          `SELECT id FROM organizations WHERE slug = 'navasanganakah' OR is_active = TRUE ORDER BY created_at ASC LIMIT 1`
        );
        const defaultOrgId = masterOrg.rows[0]?.id || '00000000-0000-0000-0000-000000000001';
        await db.query(
          `INSERT INTO organization_members (org_id, user_id, role, permissions)
           VALUES ($1, $2, 'STUDENT', '["lms:read", "lms:student"]'::jsonb)
           ON CONFLICT (org_id, user_id) DO NOTHING`,
          [defaultOrgId, user.id]
        );
      } else {
        throw new Error('Invalid email or password');
      }
    }

    const match = await CryptoEngine.comparePassword(pass, user.password_hash);
    if (!match) {
      throw new Error('Invalid email or password');
    }

    if (user.is_two_factor_enabled) {
      return TwoFactorService.generateChallenge(user);
    }

    const active = await resolveActiveMembership(user.id, user.last_active_org_id || null);
    const { orgId, role, permissions } = active;

    const accessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      orgId,
      role,
      permissions,
      isSuperAdmin: Boolean(user.is_superadmin),
    });

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await db.query(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, refreshHash, expiresAt]
    );

    const memberships = await MultiOrgService.listMemberships(user.id, orgId);

    return {
      user: { id: user.id, email: user.email, fullName: user.full_name, orgId, role },
      memberships,
      activeOrgId: orgId,
      tokens: { accessToken, refreshToken: rawRefreshToken, expiresIn: '15m' },
    };
  }

  public static async refreshAccessToken(rawRefreshToken: string) {
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const sessionRes = await db.query(
      `SELECT s.*, u.email, u.is_superadmin, u.last_active_org_id FROM user_sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.refresh_token_hash = $1 AND s.expires_at > CURRENT_TIMESTAMP`,
      [refreshHash]
    );

    if (sessionRes.rows.length === 0) {
      throw new Error('Invalid or expired refresh token');
    }

    const session = sessionRes.rows[0];
    const active = await resolveActiveMembership(session.user_id, session.last_active_org_id || null);
    const { orgId, role, permissions } = active;

    const newAccessToken = CryptoEngine.signAccessToken({
      userId: session.user_id,
      email: session.email,
      orgId,
      role,
      permissions,
      isSuperAdmin: Boolean(session.is_superadmin),
    });

    return { accessToken: newAccessToken, expiresIn: '15m' };
  }

  public static async logout(userId: string) {
    await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
    return { success: true };
  }
}
