/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Profile Controller
 *
 * Authentication is central (`/api/v1/auth/*`). This controller only serves the
 * astrology-specific extension profile — plan, API key and monthly usage — for
 * an identity the shared session guard has already verified. It deliberately
 * lives outside `/auth/*` so the module never grows a second auth gateway.
 *
 * Rule 12 compliant: Sub-250 lines.
 */

import { Context } from 'hono';
import { getMe, regenerateApiKey } from './profile.service';
import { resolveIpAddress } from './usage.service';
import { requireFreshSession } from '../../core/security/fresh-session';
import type { AstrologyAuthContext } from './astrology-auth.middleware';

export class AstrologyProfileController {
  public static async profile(c: Context) {
    try {
      const authCtx = c.get('astrologyAuth') as AstrologyAuthContext;
      const result = await getMe(authCtx.userId);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'PROFILE_FAILED', message: err.message } },
        err.message === 'User not found' ? 404 : 500
      );
    }
  }

  public static async regenerateApiKey(c: Context) {
    try {
      const authCtx = c.get('astrologyAuth') as AstrologyAuthContext;
      // Step-up: minting a fresh long-lived API key is a credential change —
      // the dashboard session must have re-authenticated recently.
      const fresh = await requireFreshSession(authCtx.sessionId || undefined);
      if (!fresh.ok) {
        if (fresh.reason === 'REAUTH_NOT_SUPPORTED') {
          return c.json(
            { success: false, error: { code: 'REAUTH_NOT_SUPPORTED', message: 'Re-authentication is not available yet.' } },
            503
          );
        }
        return c.json(
          { success: false, error: { code: 'REAUTH_REQUIRED', message: 'Please re-authenticate to regenerate your API key.' } },
          401
        );
      }
      const result = await regenerateApiKey(authCtx.userId, {
        ipAddress: resolveIpAddress(c),
        userAgent: c.req.header('user-agent'),
      });
      // The one response that ever carries the plaintext secret.
      c.header('Cache-Control', 'no-store');
      c.header('Pragma', 'no-cache');
      return c.json({
        success: true,
        data: {
          apiKey: result.apiKey,
          apiKeyLast4: result.apiKeyLast4,
          apiKeyStatus: 'active',
          plan: result.planType,
        },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'PROFILE_FAILED', message: err.message } },
        err.message === 'User not found' ? 404 : 500
      );
    }
  }
}
