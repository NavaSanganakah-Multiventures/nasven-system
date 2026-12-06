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
 * Validation failures are the only errors whose text is safe to return: they
 * describe what the caller typed. Anything else (a database error, a TypeError
 * from a non-string email) is an internal fault and must not leak through the
 * API as `err.message`.
 */
class ValidationError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD_LENGTH = 8;

export class AuthController {
  public static async register(c: Context) {
    try {
      const body = await c.req.json().catch(() => null);
      if (!body || typeof body !== 'object') {
        throw new ValidationError('INVALID_INPUT', 'Request body must be valid JSON');
      }

      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';

      if (!email || !password || !fullName) {
        throw new ValidationError(
          'INVALID_INPUT',
          'Email, password, and fullName are required'
        );
      }
      if (!EMAIL_PATTERN.test(email)) {
        throw new ValidationError('INVALID_EMAIL', 'Please enter a valid email address');
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        throw new ValidationError(
          'WEAK_PASSWORD',
          `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`
        );
      }

      const result = await AuthService.register({ ...body, email, password, fullName });
      return c.json({ success: true, message: 'User registered successfully', data: result }, 201);
    } catch (err: any) {
      if (err instanceof ValidationError) {
        return c.json({ success: false, error: { code: err.code, message: err.message } }, 400);
      }
      if (/already exists/i.test(err?.message || '')) {
        return c.json(
          { success: false, error: { code: 'EMAIL_EXISTS', message: 'An account already exists with this email address' } },
          409
        );
      }
      console.error('[auth] registration failed', err);
      return c.json(
        { success: false, error: { code: 'REGISTRATION_FAILED', message: 'Registration failed. Please try again.' } },
        500
      );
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
      const body = await c.req.json().catch(() => null);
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
      const msg = err?.message || '';
      // A temporary lockout is actionable and must reach the person; every
      // other failure looks the same from outside and must not leak internals.
      if (msg.startsWith('अत्यधिक असफल')) {
        return c.json({ success: false, error: { code: 'ACCOUNT_LOCKED', message: msg } }, 429);
      }
      return c.json(
        { success: false, error: { code: 'AUTH_FAILED', message: 'Invalid email or password' } },
        401
      );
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
      // Never reveal whether the address exists, and never leak internals.
      console.error('[auth] forgot-password failed', err);
      return c.json(
        { success: false, error: { code: 'FORGOT_FAILED', message: 'Could not send a reset code. Please try again.' } },
        400
      );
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
      const msg = err?.message || '';
      if (/at least 8/i.test(msg)) {
        return c.json(
          { success: false, error: { code: 'WEAK_PASSWORD', message: 'New password must be at least 8 characters long' } },
          400
        );
      }
      if (/invalid|expired/i.test(msg)) {
        return c.json(
          { success: false, error: { code: 'INVALID_OTP', message: 'Invalid or expired verification code' } },
          400
        );
      }
      console.error('[auth] reset-password failed', err);
      return c.json(
        { success: false, error: { code: 'RESET_FAILED', message: 'Password could not be reset. Please try again.' } },
        400
      );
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
      return c.json({ success: true, data: result });
    } catch (err: any) {
      const msg = err?.message || '';
      const expired = /expired|अक्रियता/i.test(msg);
      return c.json(
        {
          success: false,
          error: {
            code: expired ? 'SESSION_EXPIRED' : 'REFRESH_FAILED',
            message: expired
              ? 'सत्र समाप्त हो चुका है। कृपया पुनः लॉगिन करें।'
              : 'Invalid or expired refresh token',
          },
        },
        401
      );
    }
  }

  public static async logout(c: Context) {
    try {
      const user = c.get('user') as { userId?: string; sessionId?: string } | undefined;
      if (user?.userId) {
        // One device logs out; other devices keep their own sessions.
        await AuthService.logout(user.userId, user.sessionId);
      } else {
        // Access token already expired or absent: the refresh token still
        // identifies this session, so logout can revoke it from body or cookie.
        const body = await c.req.json().catch(() => ({}));
        const cookie = c.req.header('cookie') || '';
        const match = cookie.match(/nasven_refresh_token=([^;]+)/);
        const refreshToken =
          (typeof body?.refreshToken === 'string' && body.refreshToken) ||
          (match ? decodeURIComponent(match[1].trim()) : null);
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
