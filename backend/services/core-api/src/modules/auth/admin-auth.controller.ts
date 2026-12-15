/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Admin-only authentication controller.
 *
 * Mounted at `/api/v1/admin/auth`. Every path here passes
 * `requireSuperAdmin = true`, so a normal NASVEN account is refused before a
 * session or a 2FA challenge is created. The public portals keep using the
 * shared `/api/v1/auth/*` gateway.
 */

import { Context } from 'hono';
import { AuthService } from './auth.service';
import { TwoFactorService } from './two-factor.service';
import { AdminAccessError } from './admin-access';
import { extractClientContext } from '../../core/security/client-context';
import { loginFailure, refreshFailure } from './auth.errors';
import { appendAdminRefreshCookie } from '../../middlewares/sso-cookie.middleware';

const ADMIN_DENIED = {
  code: 'ADMIN_ACCESS_DENIED',
  message: 'इस खाते को एडमिन कंसोल की अनुमति नहीं है।',
};

function refreshTokenFrom(c: Context, body: any): string | null {
  if (typeof body?.refreshToken === 'string' && body.refreshToken) return body.refreshToken;
  const cookie = c.req.header('cookie') || '';
  // Admin-console cookie first (host-only, path-scoped), legacy SSO cookie as
  // transition fallback for browsers that still carry the old pair.
  const match =
    cookie.match(/nasven_admin_refresh_token=([^;]+)/) || cookie.match(/nasven_refresh_token=([^;]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return null;
  }
}

export class AdminAuthController {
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
      const result = await AuthService.login(email, password, extractClientContext(c), true);
      appendAdminRefreshCookie(c, (result as any).tokens?.refreshToken);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      if (err instanceof AdminAccessError) {
        return c.json({ success: false, error: ADMIN_DENIED }, 403);
      }
      const failure = loginFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }

  public static async verifyTwoFactor(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body?.twoFactorToken || !body?.code) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'twoFactorToken and code are required' } },
          400
        );
      }
      const result = await TwoFactorService.verifyTwoFactor(
        body.twoFactorToken,
        String(body.code),
        extractClientContext(c),
        true
      );
      appendAdminRefreshCookie(c, result.tokens?.refreshToken);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      if (err instanceof AdminAccessError) {
        return c.json({ success: false, error: ADMIN_DENIED }, 403);
      }
      if (typeof err?.message === 'string' && /अत्यधिक असफल|अमान्य OTP/.test(err.message)) {
        return c.json({ success: false, error: { code: '2FA_FAILED', message: err.message } }, 401);
      }
      return c.json(
        { success: false, error: { code: '2FA_FAILED', message: 'कोड सत्यापित नहीं हो सका। कृपया नया कोड माँगें।' } },
        401
      );
    }
  }

  public static async resendTwoFactor(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body?.twoFactorToken) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'twoFactorToken is required' } },
          400
        );
      }
      const result = await TwoFactorService.resendTwoFactor(body.twoFactorToken, true);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      if (err instanceof AdminAccessError) {
        return c.json({ success: false, error: ADMIN_DENIED }, 403);
      }
      if (typeof err?.message === 'string' && /कृपया पुनः OTP/.test(err.message)) {
        return c.json({ success: false, error: { code: '2FA_RESEND_FAILED', message: err.message } }, 429);
      }
      return c.json(
        { success: false, error: { code: '2FA_RESEND_FAILED', message: 'नया कोड नहीं भेजा जा सका।' } },
        400
      );
    }
  }

  public static async refresh(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
      const token = refreshTokenFrom(c, body);
      if (!token) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'refreshToken is required' } },
          400
        );
      }
      const result = await AuthService.refreshAccessToken(token, true);
      appendAdminRefreshCookie(c, result.refreshToken);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      if (err instanceof AdminAccessError) {
        return c.json({ success: false, error: ADMIN_DENIED }, 403);
      }
      const failure = refreshFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }
}
