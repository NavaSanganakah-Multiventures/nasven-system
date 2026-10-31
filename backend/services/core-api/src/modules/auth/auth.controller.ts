/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication & User Management Controller
 * Handles Signup, Student Registration, Login, 2FA, Password Reset & Sessions
 */

import { Context } from 'hono';
import { AuthService } from './auth.service';
import { MemberService } from './member.service';
import { TwoFactorService } from './two-factor.service';
import { PasswordResetService } from './password-reset.service';
import { StudentAuthService } from './student-auth.service';
import { enforceQuota } from '../subscriptions/quota.service';

export class AuthController {
  public static async registerStudent(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.email || !body.password || !body.fullName) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Email, password, and fullName are required' } },
          400
        );
      }
      const result = await StudentAuthService.registerStudent(body);
      return c.json({ success: true, message: 'Student registered successfully', data: result }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'STUDENT_REGISTRATION_FAILED', message: err.message } }, 400);
    }
  }

  public static async signup(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.email || !body.password || !body.fullName) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Email, password, and fullName are required' } },
          400
        );
      }
      // If no organization name is given and not an owner signup, default to Global Student Registration
      if (!body.orgName && body.role !== 'OWNER') {
        const result = await StudentAuthService.registerStudent(body);
        return c.json({ success: true, message: 'Student registered successfully', data: result }, 201);
      }
      const result = await AuthService.register(body);
      return c.json({ success: true, data: result }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SIGNUP_FAILED', message: err.message } }, 400);
    }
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
      const result = await AuthService.login(body.email, body.password);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'AUTH_FAILED', message: err.message } }, 401);
    }
  }

  public static async verifyTwoFactor(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.twoFactorToken || !body.code) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'twoFactorToken and code are required' } },
          400
        );
      }
      const result = await TwoFactorService.verifyTwoFactor(body.twoFactorToken, body.code);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_FAILED', message: err.message } }, 401);
    }
  }

  public static async enableTwoFactor(c: Context) {
    try {
      const user = c.get('user');
      const body = await c.req.json().catch(() => ({}));
      const result = await TwoFactorService.enableTwoFactor(user.userId, body.method || 'EMAIL_OTP');
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_ENABLE_FAILED', message: err.message } }, 400);
    }
  }

  public static async disableTwoFactor(c: Context) {
    try {
      const user = c.get('user');
      const body = await c.req.json();
      if (!body.currentPassword) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'currentPassword is required' } },
          400
        );
      }
      const result = await TwoFactorService.disableTwoFactor(user.userId, body.currentPassword);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_DISABLE_FAILED', message: err.message } }, 400);
    }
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
      const body = await c.req.json();
      if (!body.refreshToken) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'refreshToken is required' } },
          400
        );
      }
      const result = await AuthService.refreshAccessToken(body.refreshToken);
      return c.json({ success: true, data: result });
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
