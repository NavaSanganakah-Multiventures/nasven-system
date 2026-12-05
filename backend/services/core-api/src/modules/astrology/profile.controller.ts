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
import { getMe } from './profile.service';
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
}
