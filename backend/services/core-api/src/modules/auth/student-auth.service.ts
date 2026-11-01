/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Student Self-Registration Service
 * Global learner registration with automatic Astrology & Universal SSO provisioning
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';

export class StudentAuthService {
  public static async registerStudent(params: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
  }) {
    const emailNorm = params.email.toLowerCase().trim();
    const passwordHash = await CryptoEngine.hashPassword(params.password);

    // 1. Check existing user
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (existing.rows.length > 0) {
      throw new Error('An account already exists with this email address');
    }

    // 2. Resolve Master/Primary Academy Organization
    const masterOrg = await db.query(
      `SELECT id FROM organizations WHERE slug = 'navasanganakah' OR is_active = TRUE ORDER BY created_at ASC LIMIT 1`
    );
    const orgId = masterOrg.rows[0]?.id || '00000000-0000-0000-0000-000000000001';

    // 3. Create User in PostgreSQL
    const userRes = await db.query(
      `INSERT INTO users (email, phone, password_hash, full_name, is_verified)
       VALUES ($1, $2, $3, $4, TRUE) RETURNING id, email, full_name`,
      [emailNorm, params.phone || null, passwordHash, params.fullName]
    );
    const userId = userRes.rows[0].id;

    // 4. Enroll in Master Org as STUDENT
    await db.query(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, 'STUDENT', '["lms:read", "lms:student"]'::jsonb)
       ON CONFLICT (org_id, user_id) DO NOTHING`,
      [orgId, userId]
    );

    // 5. Initialize Student Profile
    await db.query(
      `INSERT INTO lms_student_profiles (student_id, org_id, workspace_id, full_name, email, phone)
       VALUES ($1, $2, 'ws_default', $3, $4, $5)
       ON CONFLICT (student_id) DO UPDATE SET full_name = EXCLUDED.full_name`,
      [userId, orgId, params.fullName, emailNorm, params.phone || null]
    );

    // 6. Initialize Gamification Profile (Gyan Points)
    await db.query(
      `INSERT INTO lms_gamification_profiles (student_id, org_id, workspace_id, gyan_points, tier_level, tier_title)
       VALUES ($1, $2, 'ws_default', 0, 1, 'जिज्ञासु (Seeker)')
       ON CONFLICT (student_id) DO NOTHING`,
      [userId, orgId]
    );

    // 6b. Provision Astrology Profile & Default API Key (SSO)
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
         VALUES ($1, $2, 'active')
         ON CONFLICT DO NOTHING`,
        [userId, astroApiKey]
      );
    } catch {
      // Non-blocking if astrology tables are not loaded
    }

    // 7. Issue JWT Tokens
    const accessToken = CryptoEngine.signAccessToken({
      userId,
      email: emailNorm,
      orgId,
      role: 'STUDENT',
      permissions: ['lms:read', 'lms:student'],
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
      user: {
        id: userId,
        email: emailNorm,
        fullName: params.fullName,
        role: 'STUDENT',
        orgId,
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        expiresIn: '15m',
      },
    };
  }
}
