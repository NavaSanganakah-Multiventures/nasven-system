/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Service (Live PostgreSQL 17 Direct Engine)
 * Enforces Rule 02.5: Strictly single `users` table for all monorepo portals.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { env } from '../../core/config/env';
import { apiKeyLast4, hashApiKey } from '../astrology/usage.service';
import { db } from '../../core/db/pool';
import { TwoFactorService } from './two-factor.service';
import { MultiOrgService } from './multi-org.service';
import { originForTestAwareness } from '../system/org-hygiene';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';
import { SecurityAuditService } from './security-audit.service';
import { AdminAccessError } from './admin-access';
import { EmailVerificationService } from './email-verification.service';
import {
  ensureMasterOrgId,
  resolveActiveMembership,
  insertUserSession,
  touchUserSession,
} from './org-resolution.helper';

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
    const permissions = role === 'OWNER' ? ['*'] : ['lms:read', 'lms:student'];

    if (params.orgName) {
      const orgSlug = `${params.orgName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
      const orgRes = await db.query(
        `INSERT INTO organizations (name, slug, org_type, created_via)
         VALUES ($1, $2, 'BUSINESS', $3) RETURNING id`,
        [params.orgName, orgSlug, originForTestAwareness('REGISTER')]
      );
      orgId = orgRes.rows[0].id;
      await db.query(
        `INSERT INTO workspaces (org_id, name, slug)
         VALUES ($1, $2, $3) ON CONFLICT (org_id, slug) DO NOTHING`,
        [orgId, `${params.orgName} Workspace`, `${orgSlug}-ws`]
      );
    } else {
      orgId = await ensureMasterOrgId();
    }

    const userRes = await db.query(
      `INSERT INTO users (email, phone, password_hash, full_name, is_verified, last_active_org_id)
       VALUES ($1, $2, $3, $4, FALSE, $5) RETURNING id, email, full_name`,
      [emailNorm, params.phone || null, passwordHash, params.fullName, orgId]
    );
    const userId = userRes.rows[0].id;

    await db.query(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (org_id, user_id) DO NOTHING`,
      [orgId, userId, role, JSON.stringify(permissions)]
    );

    // Vedic Domain Extension (Universal Baseline) — Phase D1: no LMS profile rows are
    // created on registration; retired SaaS tables must not be written by Core Auth.
    // The baseline key is stored as a digest only (migration 0064); its plaintext
    // is never returned here — the owner reveals a key via profile regenerate.
    const astroApiKey = 'sk_live_' + CryptoEngine.generateSecureToken(24);
    await db.query(
      `INSERT INTO astrology_api_keys (user_id, api_key_hash, api_key_last4, status)
       VALUES ($1, $2, $3, 'active') ON CONFLICT DO NOTHING`,
      [userId, hashApiKey(astroApiKey), apiKeyLast4(astroApiKey)]
    );

    // Registration proves nothing about the address yet: no session is issued
    // and no token is returned until the emailed code is confirmed.
    const verification = await EmailVerificationService.request(emailNorm);

    return {
      user: { id: userId, email: emailNorm, fullName: params.fullName, orgId, role },
      requiresEmailVerification: true,
      expiresIn: verification.expiresIn,
      devOtp: verification.devOtp,
    };
  }

  public static async login(
    email: string,
    pass: string,
    clientContext?: { ipAddress?: string; userAgent?: string },
    requireSuperAdmin = false
  ) {
    const emailNorm = email.toLowerCase().trim();
    const lockout = await LoginRateLimiter.checkLockout(emailNorm);
    if (lockout.locked) {
      SecurityAuditService.recordEvent({
        email: emailNorm, eventType: 'RATE_LIMIT_LOCKOUT', severity: 'CRITICAL',
        ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent
      }).catch(() => {});
      throw new Error(`अत्यधिक असफल प्रयास। सुरक्षा कारणों से यह खाता ${lockout.waitSeconds} सेकंड के लिए अवरुद्ध है।`);
    }

    const userRes = await db.query('SELECT * FROM users WHERE email = $1', [emailNorm]);
    const user = userRes.rows[0];

    if (!user || !(await CryptoEngine.comparePassword(pass, user.password_hash))) {
      await LoginRateLimiter.recordFailure(emailNorm);
      SecurityAuditService.recordEvent({
        email: emailNorm, eventType: 'LOGIN_FAILED', severity: 'WARNING',
        ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent
      }).catch(() => {});
      throw new Error('Invalid email or password');
    }

    await LoginRateLimiter.recordSuccess(emailNorm);

    // The admin console must refuse a normal account before a 2FA challenge or
    // a session exists; the client-side `isSuperAdmin` check is not a boundary.
    if (requireSuperAdmin && !user.is_superadmin) throw new AdminAccessError();

    // A correct password is not enough until the address is proven. Refuse
    // before a 2FA challenge or a session is created.
    if (user.is_verified !== true) {
      SecurityAuditService.recordEvent({
        userId: user.id, email: user.email, eventType: 'LOGIN_BLOCKED_UNVERIFIED',
        severity: 'WARNING', ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent,
      }).catch(() => {});
      throw new Error('EMAIL_NOT_VERIFIED');
    }

    // 2FA is mandatory for superadmins in production. CI/dev suites log in with
    // a password only; their accounts keep the flag-based behaviour.
    if (user.is_two_factor_enabled || (user.is_superadmin && env.NODE_ENV === 'production')) {
      return TwoFactorService.generateChallenge(user, clientContext);
    }

    const active = await resolveActiveMembership(user.id, user.last_active_org_id || null);
    const { orgId, role, permissions } = active;

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);

    const sessionId = await insertUserSession(user.id, refreshHash, expiresAt, clientContext);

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
      userId: user.id, orgId, email: user.email, eventType: 'LOGIN_SUCCESS',
      severity: 'INFO', ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent,
    }).catch(() => {});

    const memberships = await MultiOrgService.listMemberships(user.id, orgId);

    return {
      user: {
        id: user.id, email: user.email, fullName: user.full_name,
        orgId, role, isSuperAdmin: Boolean(user.is_superadmin),
        isTwoFactorEnabled: Boolean(user.is_two_factor_enabled || user.is_superadmin),
      },
      memberships, activeOrgId: orgId, tokens: { accessToken, refreshToken: rawRefreshToken, expiresIn: '2h' },
    };
  }

  public static async refreshAccessToken(rawRefreshToken: string, requireSuperAdmin = false) {
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const sessionRes = await db.query(
      `SELECT s.*, u.email, u.is_superadmin, u.last_active_org_id FROM user_sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.refresh_token_hash = $1`,
      [refreshHash]
    );

    if (sessionRes.rows.length === 0) {
      throw new Error('Invalid or expired refresh token');
    }

    const session = sessionRes.rows[0];
    if (requireSuperAdmin && !session.is_superadmin) throw new AdminAccessError();
    const now = Date.now();
    const lastActive = new Date(session.last_active_at || session.created_at || now).getTime();
    if (now - lastActive > 2 * 60 * 60 * 1000 || new Date(session.expires_at).getTime() < now) {
      await db.query('DELETE FROM user_sessions WHERE id = $1', [session.id]);
      throw new Error('सत्र अक्रियता (2 घंटे) के कारण समाप्त हो चुका है। (Session expired due to 2 hours of inactivity)');
    }

    await touchUserSession(session.id);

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
      refreshToken: rawRefreshToken,
      expiresIn: '2h',
    };
  }

  /**
   * Revokes one session (the current device) when its id is known. Falling back
   * to every session of the user is deliberate for callers that only have a
   * userId, but a normal logout must never sign the user out of other devices.
   */
  public static async logout(userId: string, sessionId?: string) {
    if (sessionId) {
      await db.query('DELETE FROM user_sessions WHERE id = $1 AND user_id = $2', [sessionId, userId]);
    } else {
      await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
    }
    return { success: true };
  }

  /**
   * Logout without a usable access token: the refresh token is enough to find
   * and delete its own session. Idempotent — an unknown token revokes nothing.
   */
  public static async logoutByRefreshToken(rawRefreshToken: string) {
    if (!rawRefreshToken) return { success: true };
    await db.query('DELETE FROM user_sessions WHERE refresh_token_hash = $1', [
      CryptoEngine.sha256(rawRefreshToken),
    ]);
    return { success: true };
  }
}
