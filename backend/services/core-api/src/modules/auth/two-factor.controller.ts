/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Two-Factor Authentication (2FA) Controller
 * Dedicated Controller for 2FA Verification, Resend, Enable, and Disable Flows
 * Sub-250 Lines Modular Architecture
 */

import { Context } from 'hono';
import { TwoFactorService } from './two-factor.service';
import { extractClientContext } from '../../core/security/client-context';
import { publicErrorMessage } from '../../core/http/error-response';

export class TwoFactorController {
  public static async verify(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.twoFactorToken || !body.code) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'twoFactorToken and code are required' } },
          400
        );
      }
      const clientCtx = extractClientContext(c);
      const result = await TwoFactorService.verifyTwoFactor(body.twoFactorToken, body.code, clientCtx);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_FAILED', message: publicErrorMessage(err) } }, 401);
    }
  }

  public static async resend(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.twoFactorToken) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'twoFactorToken is required' } },
          400
        );
      }
      const result = await TwoFactorService.resendTwoFactor(body.twoFactorToken);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_RESEND_FAILED', message: publicErrorMessage(err) } }, 400);
    }
  }

  public static async enable(c: Context) {
    try {
      const user = c.get('user');
      const body = await c.req.json().catch(() => ({}));
      const result = await TwoFactorService.enableTwoFactor(user.userId, body.method || 'EMAIL_OTP');
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_ENABLE_FAILED', message: publicErrorMessage(err) } }, 400);
    }
  }

  public static async disable(c: Context) {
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
      return c.json({ success: false, error: { code: '2FA_DISABLE_FAILED', message: publicErrorMessage(err) } }, 400);
    }
  }
}

