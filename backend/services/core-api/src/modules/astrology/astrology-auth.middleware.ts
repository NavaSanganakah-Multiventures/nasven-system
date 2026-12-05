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
import { generateApiKey, resolveIpAddress } from './usage.service';

export interface AstrologyAuthContext {
  userId: string;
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
    `INSERT INTO astrology_api_keys (user_id, api_key, status, plan_type)
     VALUES ($1, $2, 'active', 'free')
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [userId, apiKey]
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
        planType: planInfo.planType,
        apiKeyId: planInfo.apiKeyId,
        source: 'dashboard',
      };
    } catch {
      return c.json(
        { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: invalid or expired JWT token' } },
        401
      );
    }
  } else if (apiKey) {
    const keyRes = await db.query<ApiKeyRow>(
      `SELECT ak.id, ak.user_id, ak.status, ak.plan_type
         FROM astrology_api_keys ak
        WHERE ak.api_key = $1`,
      [apiKey]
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
    const ip = resolveIpAddress(c);
    const guestRes = await db.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM astrology_calculation_history WHERE ip_address = $1 AND created_at >= NOW() - INTERVAL '24 hours'`,
      [ip]
    ).catch(() => ({ rows: [{ count: '0' }] }));
    const count = Number(guestRes.rows[0]?.count || 0);

    if (count >= 50) {
      return c.json(
        {
          success: false,
          error: {
            code: 'GUEST_LIMIT_REACHED',
            message: 'निःशुल्क अतिथि गणना सीमा समाप्त हो गई है। कृपया असीमित गणना हेतु लॉगिन करें।',
          },
        },
        429
      );
    }

    authCtx = {
      userId: '00000000-0000-0000-0000-000000000000',
      planType: 'free',
      apiKeyId: null,
      source: 'dashboard',
    };
  }

  if (authCtx.userId !== '00000000-0000-0000-0000-000000000000') {
    const quotaError = await enforceQuota(c, authCtx);
    if (quotaError) return quotaError;
  }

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
      planType: planInfo.planType,
      apiKeyId: planInfo.apiKeyId,
      source: 'dashboard',
    } as AstrologyAuthContext);
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: invalid or expired JWT token' } },
      401
    );
  }

  await next();
}
