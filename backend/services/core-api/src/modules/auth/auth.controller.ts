/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication & User Management Controller
 * Handles Signup, Student Registration, Login, 2FA, Password Reset & Sessions
 */

import { Context } from 'hono';
import { AuthService } from './auth.service';
import { MemberService } from './member.service';
import { PasswordResetService } from './password-reset.service';
import { TwoFactorController } from './two-factor.controller';
import { extractClientContext } from '../../core/security/client-context';
import { enforceQuota } from '../subscriptions/quota.service';
import {
  parseRegistration,
  registrationFailure,
  loginFailure,
  forgotPasswordFailure,
  resetPasswordFailure,
  refreshFailure,
} from './auth.errors';

export class AuthController {
  public static async register(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      const input = parseRegistration(body);
      const result = await AuthService.register({ ...(body as object), ...input });
      return c.json({ success: true, message: 'User registered successfully', data: result }, 201);
    } catch (err: any) {
      const failure = registrationFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }

  public static async registerStudent(c: Context) {
    return AuthController.register(c);
  }

  public static async signup(c: Context) {
    return AuthController.register(c);
  }

  public static async login(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      const email = typeof body?.email === 'string' ? body.email : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      if (!email || !password) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Email and password are required' } },
          400
        );
      }
      const clientCtx = extractClientContext(c);
      const result = await AuthService.login(email, password, clientCtx);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      const failure = loginFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }

  public static async verifyTwoFactor(c: Context) {
    return TwoFactorController.verify(c);
  }

  public static async resendTwoFactor(c: Context) {
    return TwoFactorController.resend(c);
  }

  public static async enableTwoFactor(c: Context) {
    return TwoFactorController.enable(c);
  }

  public static async disableTwoFactor(c: Context) {
    return TwoFactorController.disable(c);
  }

  public static async forgotPassword(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body?.email) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'email is required' } },
          400
        );
      }
      const result = await PasswordResetService.forgotPassword(body.email);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      const failure = forgotPasswordFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }

  public static async resetPassword(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body?.email || !body?.otp || !body?.newPassword) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'email, otp, and newPassword are required' } },
          400
        );
      }
      const result = await PasswordResetService.resetPassword(body.email, body.otp, body.newPassword);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      const failure = resetPasswordFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }

  public static async refresh(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
      const cookie = c.req.header('cookie') || '';
      const m = cookie.match(/nasven_refresh_token=([^;]+)/);
      let cookieToken: string | null = null;
      if (m) {
        try {
          cookieToken = decodeURIComponent(m[1].trim());
        } catch {
          cookieToken = null;
        }
      }
      const token = body?.refreshToken || cookieToken;
      if (!token) {
        return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'refreshToken is required' } }, 400);
      }
      const result = await AuthService.refreshAccessToken(token);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      const failure = refreshFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }

  public static async logout(c: Context) {
    try {
      const user = c.get('user') as { userId?: string; sessionId?: string } | undefined;
      if (user?.userId && !user.sessionId) {
        // Session-less tokens (e.g. 2FA challenges) must never mass-revoke.
        return c.json(
          { success: false, error: { code: 'SESSION_REQUIRED', message: 'A signed-in session is required to log out.' } },
          401
        );
      }
      if (user?.userId) {
        // One device logs out; other devices keep their own sessions.
        await AuthService.logout(user.userId, user.sessionId);
      } else {
        // Access token already expired or absent: the refresh token still
        // identifies this session, so logout can revoke it from body or cookie.
        const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
        const cookie = c.req.header('cookie') || '';
        const match = cookie.match(/nasven_refresh_token=([^;]+)/);
        let cookieRefresh: string | null = null;
        if (match) {
          try {
            cookieRefresh = decodeURIComponent(match[1].trim());
          } catch {
            cookieRefresh = null;
          }
        }
        const refreshToken =
          (typeof body?.refreshToken === 'string' && body.refreshToken) ||
          cookieRefresh;
        if (refreshToken) {
          await AuthService.logoutByRefreshToken(refreshToken);
        }
      }
      return c.json({ success: true, message: 'Logged out successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LOGOUT_FAILED', message: err.message } }, 500);
    }
  }

  public static async getProfile(c: Context) {
    const user = c.get('user');
    return c.json({
      success: true,
      data: {
        userId: user?.userId,
        email: user?.email,
        orgId: user?.orgId,
        role: user?.role,
        permissions: user?.permissions,
      },
    });
  }

  public static async listMembers(c: Context) {
    try {
      const orgId = c.get('orgId') || c.get('user')?.orgId;
      const members = await MemberService.listOrgMembers(orgId);
      return c.json({ success: true, data: { total: members.length, members } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_FAILED', message: err.message } }, 500);
    }
  }

  public static async createMember(c: Context) {
    try {
      const orgId = c.get('orgId') || c.get('user')?.orgId;
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body?.email || !body?.fullName) {
        return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Email and fullName are required' } }, 400);
      }
      if (body.role && !['OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'STUDENT', 'MEMBER'].includes(body.role)) {
        return c.json({ success: false, error: { code: 'INVALID_ROLE', message: 'Role must be one of OWNER, ADMIN, MANAGER, STAFF, STUDENT, MEMBER' } }, 400);
      }
      const caller = c.get('user');
      if (body.role === 'OWNER' && !caller?.isSuperAdmin && caller?.role !== 'OWNER') {
        return c.json({ success: false, error: { code: 'FORBIDDEN', message: 'Only OWNER or Superadmin can grant OWNER role.' } }, 403);
      }
      if (body.password && body.password.length < 8) {
        return c.json({ success: false, error: { code: 'WEAK_PASSWORD', message: 'Password must be at least 8 characters long' } }, 400);
      }
      // Subscription quota enforcement (Phase 4) — plan max_users limit.
      const quotaBlock = await enforceQuota(c, orgId, 'users', 'सदस्यों');
      if (quotaBlock) return quotaBlock;
      const member = await MemberService.addOrgMember(
        orgId,
        body.email,
        body.fullName,
        body.role || 'MEMBER',
        body.password
      );
      return c.json({ success: true, data: member }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_FAILED', message: err.message } }, 400);
    }
  }

  public static async deleteMember(c: Context) {
    try {
      const orgId = c.get('orgId') || c.get('user')?.orgId;
      const targetUserId = c.req.param('id') || '';
      const removed = await MemberService.removeOrgMember(orgId, targetUserId);
      if (!removed) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Member not found' } }, 404);
      }
      return c.json({ success: true, message: 'Member removed successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: err.message } }, 500);
    }
  }
}
