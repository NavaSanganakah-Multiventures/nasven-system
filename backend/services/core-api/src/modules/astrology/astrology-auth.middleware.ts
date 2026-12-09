/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — API Access Middleware
 *  - Flow 1: x-api-key header (public API consumers)
 *  - Flow 2: Bearer JWT (dashboard & SSO cross-app users)
 *  - Quota enforcement with core `users` table auto-provisioning
 */

import { Context, Next } from 'hono';
import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { checkUserSession } from '../../middlewares/session-guard';
import { apiKeyLast4, generateApiKey, hashApiKey } from './usage.service';

/** Dummy owner used by the public calculation namespace; never a real user. */
export const GUEST_USER_ID = '00000000-0000-0000-0000-000000000000';

export interface AstrologyAuthContext {
  userId: string;
  orgId?: string | null;
  planType: string;
  apiKeyId: string | null;
  source: 'api' | 'dashboard';
}

interface ApiKeyRow {
  id: string;
  user_id: string;
  status: string;
  plan_type: string;
}

interface PlanLimitRow {
  dashboard_limit: number;
  api_limit: number;
}

const DEFAULT_FREE_LIMITS: PlanLimitRow = { dashboard_limit: 100, api_limit: 50 };

function currentMonth(): string {
  return new Date().toISOString().substring(0, 7);
}

/**
 * One error shape for every token failure, matching the central auth
 * middleware. The frontend keys off these codes to decide between "refresh the
 * session" and "send the person to the login page"; a raw `invalid or expired`
 * sentence must never reach the screen.
 */
function tokenFailure(error: unknown): { code: string; message: string } {
  const expired = error instanceof Error && error.name === 'TokenExpiredError';
  return expired
    ? { code: 'TOKEN_EXPIRED', message: 'Access token has expired. Please log in again.' }
    : { code: 'INVALID_TOKEN', message: 'Access token is invalid or corrupted.' };
}

interface UserPlanInfo {
  planType: string;
  apiKeyId: string | null;
}

async function resolvePlanInfo(userId: string): Promise<UserPlanInfo | null> {
  const keyRes = await db.query<{ id: string; plan_type: string }>(
    "SELECT id, plan_type FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1",
    [userId]
  );
  if (keyRes.rows.length > 0 && keyRes.rows[0].plan_type) {
    return {
      planType: keyRes.rows[0].plan_type,
      apiKeyId: keyRes.rows[0].id,
    };
  }

  const coreUser = await db.query<{ id: string }>(
    'SELECT id FROM users WHERE id = $1',
    [userId]
  );
  if (!coreUser.rows[0]) return null;

  const apiKey = generateApiKey();
  const insertRes = await db.query<{ id: string }>(
    `INSERT INTO astrology_api_keys (user_id, api_key_hash, api_key_last4, status, plan_type)
     VALUES ($1, $2, $3, 'active', 'free')
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [userId, hashApiKey(apiKey), apiKeyLast4(apiKey)]
  );
  return {
    planType: 'free',
    apiKeyId: insertRes.rows[0]?.id || null,
  };
}

async function enforceQuota(
  c: Context,
  authCtx: AstrologyAuthContext
): Promise<Response | null> {
  const planRes = await db.query<PlanLimitRow>(
    'SELECT dashboard_limit, api_limit FROM astrology_plans WHERE name = $1',
    [authCtx.planType]
  );
  const limits = planRes.rows[0] || DEFAULT_FREE_LIMITS;
  const limit = authCtx.source === 'dashboard' ? limits.dashboard_limit : limits.api_limit;

  const usageRes = await db.query<{ count: string }>(
    'SELECT COUNT(*) AS count FROM astrology_api_usage WHERE user_id = $1 AND source = $2 AND year_month = $3',
    [authCtx.userId, authCtx.source, currentMonth()]
  );
  const currentUsage = Number(usageRes.rows[0]?.count || 0);

  if (currentUsage >= limit) {
    return c.json(
      {
        success: false,
        error: {
          code: 'QUOTA_EXCEEDED',
          message: `You have reached your monthly limit of ${limit} ${authCtx.source} requests for the ${authCtx.planType} plan. Please upgrade your plan.`,
        },
      },
      402
    );
  }
  return null;
}

export async function astrologyAuthMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  const apiKey = c.req.header('x-api-key');

  let authCtx: AstrologyAuthContext;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const payload = CryptoEngine.verifyAccessToken(token);
      const session = await checkUserSession(payload);
      if (!session.ok) {
        return c.json(
          { success: false, error: { code: session.code, message: session.message } },
          session.status
        );
      }
      const planInfo = await resolvePlanInfo(payload.userId);
      if (!planInfo) {
        return c.json(
          { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: user no longer exists' } },
          401
        );
      }
      authCtx = {
        userId: payload.userId,
        orgId: payload.orgId || null,
        planType: planInfo.planType,
        apiKeyId: planInfo.apiKeyId,
        source: 'dashboard',
      };
    } catch (error) {
      return c.json({ success: false, error: tokenFailure(error) }, 401);
    }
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

  try {
    const payload = CryptoEngine.verifyAccessToken(authHeader.split(' ')[1]);
    const session = await checkUserSession(payload);
    if (!session.ok) {
      return c.json(
        { success: false, error: { code: session.code, message: session.message } },
        session.status
      );
    }
    const planInfo = await resolvePlanInfo(payload.userId);
    if (!planInfo) {
      return c.json(
        { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: user no longer exists' } },
        401
      );
    }
    c.set('astrologyAuth', {
      userId: payload.userId,
      orgId: payload.orgId || null,
      planType: planInfo.planType,
      apiKeyId: planInfo.apiKeyId,
      source: 'dashboard',
    } as AstrologyAuthContext);
  } catch (error) {
    return c.json({ success: false, error: tokenFailure(error) }, 401);
  }

  await next();
}
