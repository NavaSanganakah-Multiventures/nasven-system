/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Service (Live PostgreSQL 17 Direct Engine)
 * 100% In-House Bcrypt, JWT, Multi-Tenant Session Management
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { TwoFactorService } from './two-factor.service';

/**
 * Reserved LMS namespace for users who are not a member of any organization.
 * It is intentionally NOT a row in `organizations`; LMS tables store it as a
 * plain VARCHAR tenant key. The user id suffix keeps each org-less student's
 * data isolated from every other org-less student.
 */
const ORGLESS_STUDENT_NAMESPACE = 'global_student';
const ORGLESS_STUDENT_ROLE = 'STUDENT';
const ORGLESS_STUDENT_PERMISSIONS = ['lms:read'];

function orglessStudentNamespace(userId: string): string {
  return `${ORGLESS_STUDENT_NAMESPACE}_${userId}`;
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
      // 1. Check existing user
      const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
      if (existingUser.rows.length > 0) {
        throw new Error('User already exists with this email');
      }

      // 2. Create Organization
      const orgRes = await db.query(
        `INSERT INTO organizations (name, slug, org_type)
         VALUES ($1, $2, 'BUSINESS') RETURNING id, name`,
        [orgName, orgSlug]
      );
      const orgId = orgRes.rows[0].id;

      // 3. Create User
      const userRes = await db.query(
        `INSERT INTO users (email, phone, password_hash, full_name, is_verified)
         VALUES ($1, $2, $3, $4, TRUE) RETURNING id, email, full_name`,
        [emailNorm, params.phone || null, passwordHash, params.fullName]
      );
      const userId = userRes.rows[0].id;

      // 4. Create Organization Member (OWNER)
      await db.query(
        `INSERT INTO organization_members (org_id, user_id, role, permissions)
         VALUES ($1, $2, 'OWNER', '["*"]'::jsonb)`,
        [orgId, userId]
      );

      // 5. Generate Access & Refresh Tokens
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

      // 6. Record Session in PostgreSQL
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
    if (userRes.rows.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = userRes.rows[0];
    const match = await CryptoEngine.comparePassword(pass, user.password_hash);
    if (!match) {
      throw new Error('Invalid email or password');
    }

    // Two-Factor Authentication Check
    if (user.is_two_factor_enabled) {
      return TwoFactorService.generateChallenge(user);
    }

    const memberRes = await db.query(
      `SELECT org_id, role, permissions FROM organization_members WHERE user_id = $1 LIMIT 1`,
      [user.id]
    );

    const membership = memberRes.rows[0];
    const orgId = membership?.org_id || orglessStudentNamespace(user.id);
    const role = membership?.role || ORGLESS_STUDENT_ROLE;
    const permissions = membership?.permissions || ORGLESS_STUDENT_PERMISSIONS;

    const accessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      orgId,
      role,
      permissions,
    });

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await db.query(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, refreshHash, expiresAt]
    );

    return {
      user: { id: user.id, email: user.email, fullName: user.full_name, orgId, role },
      tokens: { accessToken, refreshToken: rawRefreshToken, expiresIn: '15m' },
    };
  }

  public static async refreshAccessToken(rawRefreshToken: string) {
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const sessionRes = await db.query(
      `SELECT s.*, u.email FROM user_sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.refresh_token_hash = $1 AND s.expires_at > CURRENT_TIMESTAMP`,
      [refreshHash]
    );

    if (sessionRes.rows.length === 0) {
      throw new Error('Invalid or expired refresh token');
    }

    const session = sessionRes.rows[0];
    const memberRes = await db.query(
      `SELECT org_id, role, permissions FROM organization_members WHERE user_id = $1 LIMIT 1`,
      [session.user_id]
    );

    const membership = memberRes.rows[0];
    const orgId = membership?.org_id || orglessStudentNamespace(session.user_id);
    const role = membership?.role || ORGLESS_STUDENT_ROLE;
    const permissions = membership?.permissions || ORGLESS_STUDENT_PERMISSIONS;

    const newAccessToken = CryptoEngine.signAccessToken({
      userId: session.user_id,
      email: session.email,
      orgId,
      role,
      permissions,
    });

    return { accessToken: newAccessToken, expiresIn: '15m' };
  }

  public static async logout(userId: string) {
    await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
    return { success: true };
  }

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

  public static async addOrgMember(orgId: string, email: string, fullName: string, role: string) {
    const emailNorm = email.toLowerCase().trim();
    let userId: string;

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (existing.rows.length > 0) {
      userId = existing.rows[0].id;
    } else {
      const tempHash = await CryptoEngine.hashPassword(CryptoEngine.generateSecureToken(16));
      const newUser = await db.query(
        `INSERT INTO users (email, password_hash, full_name, is_verified)
         VALUES ($1, $2, $3, TRUE) RETURNING id`,
        [emailNorm, tempHash, fullName]
      );
      userId = newUser.rows[0].id;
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
