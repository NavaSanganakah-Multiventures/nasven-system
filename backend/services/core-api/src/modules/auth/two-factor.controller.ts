/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Two-Factor Authentication (2FA) Controller
 * Dedicated Controller for 2FA Verification, Resend, Enable, and Disable Flows
 * Sub-250 Lines Modular Architecture
 */

import { Context } from 'hono';
import { TwoFactorService } from './two-factor.service';
import { extractClientContext } from '../../core/security/client-context';
import { requireFreshSession } from '../../core/security/fresh-session';

// Step-up gate shared by the legacy enable/disable endpoints: a long-lived
// session alone must not change credential settings (same rule as
// /security/toggle-2fa and change-password).
async function freshGate(c: Context) {
  const user = c.get('user');
  const fresh = await requireFreshSession(user?.sessionId);
  if (fresh.ok) return null;
  if (fresh.reason === 'REAUTH_NOT_SUPPORTED') {
    return c.json(
      { success: false, error: { code: 'REAUTH_NOT_SUPPORTED', message: 'Re-authentication is not available yet.' } },
      503
    );
  }
  return c.json(
    { success: false, error: { code: 'REAUTH_REQUIRED', message: 'Please re-authenticate to change your two-factor settings.' } },
    401
  );
}

export class TwoFactorController {
  public static async verify(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>();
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
      return c.json({ success: false, error: { code: '2FA_FAILED', message: err.message } }, 401);
    }
  }

  public static async resend(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>();
      if (!body.twoFactorToken) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'twoFactorToken is required' } },
          400
        );
      }
      const result = await TwoFactorService.resendTwoFactor(body.twoFactorToken);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_RESEND_FAILED', message: err.message } }, 400);
    }
  }

  public static async enable(c: Context) {
    try {
      const blocked = await freshGate(c);
      if (blocked) return blocked;
      const user = c.get('user');
      const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
      const result = await TwoFactorService.enableTwoFactor(user.userId, body.method || 'EMAIL_OTP', extractClientContext(c));
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_ENABLE_FAILED', message: err.message } }, 400);
    }
  }

  public static async disable(c: Context) {
    try {
      const blocked = await freshGate(c);
      if (blocked) return blocked;
      const user = c.get('user');
      const body = await c.req.json<Record<string, any>>();
      if (!body.currentPassword) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'currentPassword is required' } },
          400
        );
      }
      const result = await TwoFactorService.disableTwoFactor(user.userId, body.currentPassword, extractClientContext(c));
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: '2FA_DISABLE_FAILED', message: err.message } }, 400);
    }
  }
}

