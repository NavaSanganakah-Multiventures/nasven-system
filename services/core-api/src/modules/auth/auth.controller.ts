/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Authentication Controller
 * Handles incoming HTTP requests for in-house auth.
 */

import { Context } from 'hono';
import { AuthService } from './auth.service';

export class AuthController {
  public static async register(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.email || !body.password || !body.fullName) {
        return c.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_FAILED',
              message: 'email, password, and fullName are required',
            },
          },
          400
        );
      }

      const result = await AuthService.register(body);
      return c.json({ success: true, data: result }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'REGISTRATION_FAILED', message: err.message } },
        400
      );
    }
  }

  public static async login(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.email || !body.password) {
        return c.json(
          {
            success: false,
            error: { code: 'VALIDATION_FAILED', message: 'email and password are required' },
          },
          400
        );
      }

      const result = await AuthService.login(body.email, body.password);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'AUTH_FAILED', message: err.message } },
        401
      );
    }
  }

  public static async refresh(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.refreshToken) {
        return c.json(
          {
            success: false,
            error: { code: 'MISSING_REFRESH_TOKEN', message: 'refreshToken is required' },
          },
          400
        );
      }

      const result = await AuthService.refreshAccessToken(body.refreshToken);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'REFRESH_FAILED', message: err.message } },
        401
      );
    }
  }

  public static async generateOtp(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.identifier || !body.purpose) {
        return c.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_FAILED',
              message: 'identifier and purpose are required',
            },
          },
          400
        );
      }

      const result = await AuthService.generateOtp(body.identifier, body.purpose);
      return c.json({
        success: true,
        message: 'OTP dispatched successfully',
        data: { expiresInMinutes: result.expiresInMinutes, testOtp: result.otp },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'OTP_ERROR', message: err.message } },
        500
      );
    }
  }

  public static async verifyOtp(c: Context) {
    try {
      const body = await c.req.json();
      const verified = await AuthService.verifyOtp(
        body.identifier,
        body.purpose,
        body.otp
      );

      if (!verified) {
        return c.json(
          { success: false, error: { code: 'INVALID_OTP', message: 'Invalid or expired OTP' } },
          400
        );
      }

      return c.json({ success: true, message: 'OTP verified successfully' });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'OTP_VERIFY_ERROR', message: err.message } },
        500
      );
    }
  }

  public static async me(c: Context) {
    const user = c.get('user');
    return c.json({ success: true, data: user });
  }
}
