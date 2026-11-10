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


/**
 * Token transport policy.
 *
 * Browser apps never need tokens in the JSON body: the API sets HttpOnly
 * cookies, and JavaScript cannot read those either. Returning the tokens in
 * the body only widens the XSS surface, so by default we do not.
 *
 * Machine clients (scripts, mobile, server-to-server) keep the old behaviour
 * and can also ask for it explicitly with:  X-Nasven-Token-Transport: body
 */
const TOKEN_TRANSPORT_HEADER = 'x-nasven-token-transport';

function isBrowserClient(c: Context): boolean {
  const ua = (c.req.header('user-agent') || '').toLowerCase();
  return ['mozilla', 'chrome', 'safari', 'firefox', 'edg/'].some((token) => ua.includes(token));
}

function issueTokensInBody(c: Context): boolean {
  const requested = (c.req.header(TOKEN_TRANSPORT_HEADER) || '').toLowerCase().trim();
  if (requested === 'body') return true;
  if (requested === 'cookie') return false;
  return !isBrowserClient(c);
}

function extractTokens(result: any): { accessToken?: string; refreshToken?: string } {
  return {
    accessToken: result?.tokens?.accessToken || result?.accessToken,
    refreshToken: result?.tokens?.refreshToken || result?.refreshToken,
  };
}

/**
 * Registers the issued tokens on the context (so the SSO cookie middleware can
 * set HttpOnly cookies) and strips them from the body for browser callers.
 */
function shapeAuthResult<T>(c: Context, result: T): T {
  const { accessToken, refreshToken } = extractTokens(result);
  if (accessToken || refreshToken) {
    (c as any).set('authTokens', { accessToken, refreshToken });
  }
  if (issueTokensInBody(c) || !result || typeof result !== 'object') return result;

  const clone = { ...(result as any) };
  delete clone.tokens;
  delete clone.accessToken;
  delete clone.refreshToken;
  clone.tokenTransport = 'cookie';
  return clone as T;
}

export class AuthController {
  public static async register(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.email || !body.password || !body.fullName) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Email, password, and fullName are required' } },
          400
        );
      }
      const result = await AuthService.register(body);
      return c.json(
        { success: true, message: 'User registered successfully', data: shapeAuthResult(c, result) },
        201
      );
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'REGISTRATION_FAILED', message: err.message } }, 400);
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
      const body = await c.req.json();
      if (!body.email || !body.password) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Email and password are required' } },
          400
        );
      }
      const clientCtx = extractClientContext(c);
      const result = await AuthService.login(body.email, body.password, clientCtx);
      return c.json({ success: true, data: shapeAuthResult(c, result) });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'AUTH_FAILED', message: err.message } }, 401);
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
      const body = await c.req.json();
      if (!body.email) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'email is required' } },
          400
        );
      }
      const result = await PasswordResetService.forgotPassword(body.email);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FORGOT_FAILED', message: err.message } }, 400);
    }
  }

  public static async resetPassword(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.email || !body.otp || !body.newPassword) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'email, otp, and newPassword are required' } },
          400
        );
      }
      const result = await PasswordResetService.resetPassword(body.email, body.otp, body.newPassword);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'RESET_FAILED', message: err.message } }, 400);
    }
  }

  public static async refresh(c: Context) {
    try {
      const body = await c.req.json().catch(() => ({}));
      const cookie = c.req.header('cookie') || '';
      const m = cookie.match(/nasven_refresh_token=([^;]+)/);
      const token = body?.refreshToken || (m ? decodeURIComponent(m[1].trim()) : null);
      if (!token) {
        return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'refreshToken is required' } }, 400);
      }
      const result = await AuthService.refreshAccessToken(token);
      return c.json({ success: true, data: shapeAuthResult(c, result) });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'REFRESH_FAILED', message: err.message } }, 401);
    }
  }

  public static async logout(c: Context) {
    try {
      const user = c.get('user');
      if (user?.userId) {
        await AuthService.logout(user.userId);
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
        isSuperAdmin: Boolean((user as { isSuperAdmin?: boolean } | undefined)?.isSuperAdmin),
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
      const body = await c.req.json();
      if (!body.email || !body.fullName) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Email and fullName are required' } },
          400
        );
      }
      if (body.role && !['OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'STUDENT', 'MEMBER'].includes(body.role)) {
        return c.json(
          { success: false, error: { code: 'INVALID_ROLE', message: `Role must be one of OWNER, ADMIN, MANAGER, STAFF, STUDENT, MEMBER` } },
          400
        );
      }
      if (body.password && body.password.length < 8) {
        return c.json(
          { success: false, error: { code: 'WEAK_PASSWORD', message: 'Password must be at least 8 characters long' } },
          400
        );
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
