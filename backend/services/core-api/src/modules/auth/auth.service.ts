/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Service (Live PostgreSQL 17 Direct Engine)
 * Enforces Rule 02.5: Strictly single `users` table for all monorepo portals.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { TwoFactorService } from './two-factor.service';
import { MultiOrgService } from './multi-org.service';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';
import { SecurityAuditService } from './security-audit.service';
import { env } from '../../core/config/env';

const ORGLESS_STUDENT_NAMESPACE = 'global_student';
const ORGLESS_STUDENT_ROLE = 'STUDENT';
const ORGLESS_STUDENT_PERMISSIONS = ['lms:read'];

const orglessStudentNamespace = (userId: string) => `${ORGLESS_STUDENT_NAMESPACE}_${userId}`;

async function resolveActiveMembership(
  userId: string,
  lastActiveOrgId: string | null
): Promise<{ orgId: string; role: string; permissions: string[] }> {
  const memberRes = await db.query(
    `SELECT om.org_id, om.role, om.permissions
     FROM organization_members om
     JOIN organizations o ON o.id = om.org_id AND o.is_active = TRUE
     WHERE om.user_id = $1 AND om.is_active = TRUE
     ORDER BY (om.org_id = $2) DESC,
              (om.role = 'OWNER') DESC,
              (om.role = 'ADMIN') DESC,
              (om.role = 'MANAGER') DESC,
              (om.role = 'STAFF') DESC,
              om.joined_at ASC
     LIMIT 1`,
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
    email: string; password: string; fullName: string; phone?: string; orgName?: string; role?: string; portal?: string;
  }) {
    const emailNorm = params.email.toLowerCase().trim();
    const passwordHash = await CryptoEngine.hashPassword(params.password);

    const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (existingUser.rows.length > 0) {
      throw new Error('An account already exists with this email address');
    }

    let orgId: string;
    const role = params.orgName ? 'OWNER' : 'STUDENT';
    let permissions = role === 'OWNER' ? ['*'] : ['lms:read', 'lms:student'];

    if (params.orgName) {
      const orgSlug = `${params.orgName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
      const orgRes = await db.query(
        `INSERT INTO organizations (name, slug, org_type) VALUES ($1, $2, 'BUSINESS') RETURNING id`,
        [params.orgName, orgSlug]
      );
      orgId = orgRes.rows[0].id;
    } else {
      // Security review H1: an org-less signup used to be written into the
      // OLDEST ACTIVE organization in the database — i.e. a stranger landed in
      // a real customer's tenant. Each org-less account now gets its own
      // private personal organization instead.
      const personalSlug = `personal-${Date.now().toString(36)}-${CryptoEngine.generateSecureToken(4)}`;
      const personalOrg = await db.query(
        `INSERT INTO organizations (name, slug, org_type)
         VALUES ($1, $2, 'PERSONAL') RETURNING id`,
        [`${params.fullName || 'Personal'} Workspace`, personalSlug]
      );
      orgId = personalOrg.rows[0].id;
    }

    const userRes = await db.query(
      `INSERT INTO users (email, phone, password_hash, full_name, is_verified)
       VALUES ($1, $2, $3, $4, TRUE) RETURNING id, email, full_name`,
      [emailNorm, params.phone || null, passwordHash, params.fullName]
    );
    const userId = userRes.rows[0].id;

    await db.query(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (org_id, user_id) DO NOTHING`,
      [orgId, userId, role, JSON.stringify(permissions)]
    );

    // Modular Domain Extensions (Universal Baseline)
    await db.query(`INSERT INTO lms_student_profiles (student_id, org_id, workspace_id, full_name, email, phone) VALUES ($1, $2, 'ws_default', $3, $4, $5) ON CONFLICT (student_id) DO UPDATE SET full_name = EXCLUDED.full_name`, [userId, orgId, params.fullName, emailNorm, params.phone || null]);
    await db.query(`INSERT INTO lms_gamification_profiles (student_id, org_id, workspace_id, gyan_points, tier_level, tier_title) VALUES ($1, $2, 'ws_default', 0, 1, 'जिज्ञासु (Seeker)') ON CONFLICT (student_id) DO NOTHING`, [userId, orgId]);
    const astroApiKey = 'sk_live_' + CryptoEngine.generateSecureToken(24);
    await db.query(`INSERT INTO astrology_api_keys (user_id, api_key, status) VALUES ($1, $2, 'active') ON CONFLICT DO NOTHING`, [userId, astroApiKey]);

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);

    const sessionRes = await db.query(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at, last_active_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP) RETURNING id`,
      [userId, refreshHash, expiresAt]
    );
    const sessionId = sessionRes.rows[0].id;

    const accessToken = CryptoEngine.signAccessToken({
      userId,
      email: emailNorm,
      sessionId,
      orgId,
      role,
      permissions,
      isSuperAdmin: false,
    });

    return {
      user: { id: userId, email: emailNorm, fullName: params.fullName, orgId, role },
      tokens: { accessToken, refreshToken: rawRefreshToken, expiresIn: env.JWT_ACCESS_EXPIRES_IN },
      astrologyApiKey: astroApiKey,
    };
  }

  public static async login(email: string, pass: string, clientContext?: { ipAddress?: string; userAgent?: string }) {
    const emailNorm = email.toLowerCase().trim();
    const limiterKeys = LoginRateLimiter.keysFor(emailNorm, clientContext?.ipAddress);
    const lockout = await LoginRateLimiter.checkLockoutMany(limiterKeys);
    if (lockout.locked) {
      SecurityAuditService.recordEvent({ email: emailNorm, eventType: 'RATE_LIMIT_LOCKOUT', severity: 'CRITICAL', ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent }).catch(() => {});
      throw new Error(`अत्यधिक असफल प्रयास। सुरक्षा कारणों से यह खाता ${lockout.waitSeconds} सेकंड के लिए अवरुद्ध है।`);
    }

    const userRes = await db.query('SELECT * FROM users WHERE email = $1', [emailNorm]);
    const user = userRes.rows[0];

    if (!user || !(await CryptoEngine.comparePassword(pass, user.password_hash))) {
      await LoginRateLimiter.recordFailureMany(limiterKeys);
      SecurityAuditService.recordEvent({ email: emailNorm, eventType: 'LOGIN_FAILED', severity: 'WARNING', ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent }).catch(() => {});
      throw new Error('Invalid email or password');
    }

    await LoginRateLimiter.clearKeys(limiterKeys);

    if (user.is_two_factor_enabled) {
      return TwoFactorService.generateChallenge(user, clientContext);
    }

    const active = await resolveActiveMembership(user.id, user.last_active_org_id || null);
    const { orgId, role, permissions } = active;

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);

    const sessionRes = await db.query(
      `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at, ip_address, user_agent, last_active_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP) RETURNING id`,
      [user.id, refreshHash, expiresAt, clientContext?.ipAddress || null, clientContext?.userAgent || null]
    );
    const sessionId = sessionRes.rows[0].id;

    const accessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      sessionId,
      orgId,
      role,
      permissions,
      isSuperAdmin: Boolean(user.is_superadmin),
    });

    SecurityAuditService.recordEvent({
      userId: user.id,
      orgId,
      email: user.email,
      eventType: 'LOGIN_SUCCESS',
      severity: 'INFO',
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
    }).catch(() => {});

    const memberships = await MultiOrgService.listMemberships(user.id, orgId);

    return {
      user: { id: user.id, email: user.email, fullName: user.full_name, orgId, role, isSuperAdmin: Boolean(user.is_superadmin) },
      memberships, activeOrgId: orgId, tokens: { accessToken, refreshToken: rawRefreshToken, expiresIn: env.JWT_ACCESS_EXPIRES_IN },
    };
  }

  public static async refreshAccessToken(rawRefreshToken: string) {
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const sessionRes = await db.query(
      `SELECT s.*, u.email, u.is_superadmin, u.last_active_org_id FROM user_sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.refresh_token_hash = $1`,
      [refreshHash]
    );

    if (sessionRes.rows.length === 0) {
      // Security review M7 (reuse detection): a token that is no longer the
      // session's current hash but matches its previous hash was already
      // rotated — i.e. it was replayed. Kill the whole session.
      const replayRes = await db.query(
        `SELECT id FROM user_sessions WHERE previous_refresh_token_hash = $1 LIMIT 1`,
        [refreshHash]
      );
      if (replayRes.rows.length > 0) {
        await db.query('DELETE FROM user_sessions WHERE id = $1', [replayRes.rows[0].id]);
        SecurityAuditService.recordEvent({
          email: 'refresh_token_reuse',
          eventType: 'REFRESH_TOKEN_REUSE_DETECTED',
          severity: 'CRITICAL',
        }).catch(() => {});
      }
      throw new Error('Invalid or expired refresh token');
    }

    const session = sessionRes.rows[0];
    const now = Date.now();
    const lastActive = new Date(session.last_active_at || session.created_at).getTime();
    if (now - lastActive > 2 * 60 * 60 * 1000 || new Date(session.expires_at).getTime() < now) {
      await db.query('DELETE FROM user_sessions WHERE id = $1', [session.id]);
      throw new Error('सत्र अक्रियता (2 घंटे) के कारण समाप्त हो चुका है। (Session expired due to 2 hours of inactivity)');
    }

    // Security review M7: rotate the refresh token on every use.
    const rotatedRefreshToken = CryptoEngine.generateSecureToken(32);
    const rotatedHash = CryptoEngine.sha256(rotatedRefreshToken);

    await db.query(
      `UPDATE user_sessions
       SET last_active_at = CURRENT_TIMESTAMP,
           expires_at = CURRENT_TIMESTAMP + INTERVAL '2 hours',
           refresh_token_hash = $2,
           previous_refresh_token_hash = $1
       WHERE id = $3`,
      [refreshHash, rotatedHash, session.id]
    );

    const active = await resolveActiveMembership(session.user_id, session.last_active_org_id || null);
    const { orgId, role, permissions } = active;

    const newAccessToken = CryptoEngine.signAccessToken({
      userId: session.user_id,
      email: session.email,
      sessionId: session.id,
      orgId,
      role,
      permissions,
      isSuperAdmin: Boolean(session.is_superadmin),
    });

    return {
      accessToken: newAccessToken,
      refreshToken: rotatedRefreshToken,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    };
  }

  public static async logout(userId: string) {
    await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
    return { success: true };
  }
}
