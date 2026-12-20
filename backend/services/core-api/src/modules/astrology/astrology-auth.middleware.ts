/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — API Access Middleware
 *  - Flow 1: x-api-key header (public API consumers)
 *  - Flow 2: Bearer JWT (dashboard & SSO cross-app users)
 *  - Quota enforcement with core `users` table auto-provisioning
 */

import { Context, Next } from 'hono';
import { db } from '../../core/db/pool';
import { hashApiKey } from './usage.service';
import { enforceQuota } from './astrology-auth.plan';
import { verifyBearerAuth } from './astrology-auth.bearer';

/** Dummy owner used by the public calculation namespace; never a real user. */
export const GUEST_USER_ID = '00000000-0000-0000-0000-000000000000';

export interface AstrologyAuthContext {
  userId: string;
  orgId?: string | null;
  planType: string;
  apiKeyId: string | null;
  source: 'api' | 'dashboard';
  sessionId?: string | null;
}

interface ApiKeyRow {
  id: string;
  user_id: string;
  status: string;
  plan_type: string;
}

export async function astrologyAuthMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  const apiKey = c.req.header('x-api-key');

  let authCtx: AstrologyAuthContext;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = await verifyBearerAuth(c, authHeader);
    if (!bearer.ok) return bearer.response;
    authCtx = bearer.authCtx;
  } else if (apiKey) {
    const keyRes = await db.query<ApiKeyRow>(
      `SELECT ak.id, ak.user_id, ak.status, ak.plan_type
         FROM astrology_api_keys ak
        WHERE ak.api_key_hash = $1`,
      [hashApiKey(apiKey)]
    );
    const keyRow = keyRes.rows[0];
    if (!keyRow) {
      return c.json(
        { success: false, error: { code: 'INVALID_API_KEY', message: 'Unauthorized: Invalid API Key' } },
        401
      );
    }
    if (keyRow.status !== 'active') {
      return c.json(
        { success: false, error: { code: 'API_KEY_REVOKED', message: 'Forbidden: API Key is revoked or inactive' } },
        403
      );
    }
    authCtx = {
      userId: keyRow.user_id,
      planType: keyRow.plan_type || 'free',
      apiKeyId: keyRow.id,
      source: 'api',
    };
  } else {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_CREDENTIALS',
          message:
            'Authentication required. Send Authorization: Bearer <token> or x-api-key. Logged-out visitors can use /api/v1/public/astrology.',
        },
      },
      401
    );
  }

  const quotaError = await enforceQuota(c, authCtx);
  if (quotaError) return quotaError;

  c.set('astrologyAuth', authCtx);
  await next();
}

/** Bearer-only guard for dashboard endpoints (kundli save/list). */
export async function astrologyUserMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'JWT Token required.' } },
      401
    );
  }

  const bearer = await verifyBearerAuth(c, authHeader);
  if (!bearer.ok) return bearer.response;
  c.set('astrologyAuth', bearer.authCtx);

  await next();
}
