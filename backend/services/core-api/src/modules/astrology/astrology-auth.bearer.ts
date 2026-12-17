/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — shared Bearer JWT verification.
 *
 * Used by both astrologyAuthMiddleware (x-api-key OR Bearer) and
 * astrologyUserMiddleware (Bearer-only dashboard routes), so the session,
 * plan and identity checks can never drift between the two entry points.
 */

import type { Context } from 'hono';
import { CryptoEngine } from '../../core/security/crypto';
import { checkUserSession } from '../../middlewares/session-guard';
import { resolvePlanInfo, tokenFailure } from './astrology-auth.plan';
import type { AstrologyAuthContext } from './astrology-auth.middleware';

export type BearerResult =
  | { ok: true; authCtx: AstrologyAuthContext }
  | { ok: false; response: Response };

/** Verifies the Bearer access token, its sign-in session and the user's plan. */
export async function verifyBearerAuth(c: Context, authHeader: string): Promise<BearerResult> {
  try {
    const payload = CryptoEngine.verifyAccessToken(authHeader.split(' ')[1]);
    const session = await checkUserSession(payload);
    if (!session.ok) {
      return {
        ok: false,
        response: c.json(
          { success: false, error: { code: session.code, message: session.message } },
          session.status
        ),
      };
    }
    const planInfo = await resolvePlanInfo(payload.userId);
    if (!planInfo) {
      return {
        ok: false,
        response: c.json(
          { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: user no longer exists' } },
          401
        ),
      };
    }
    return {
      ok: true,
      authCtx: {
        userId: payload.userId,
        orgId: payload.orgId || null,
        planType: planInfo.planType,
        apiKeyId: planInfo.apiKeyId,
        source: 'dashboard',
        sessionId: payload.sessionId || null,
      },
    };
  } catch (error) {
    return {
      ok: false,
      response: c.json({ success: false, error: tokenFailure(error) }, 401),
    };
  }
}
