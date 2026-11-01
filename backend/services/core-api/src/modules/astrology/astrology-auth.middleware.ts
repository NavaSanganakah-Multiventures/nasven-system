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

async function resolvePlanType(userId: string): Promise<string | null> {
  const planRes = await db.query<{ plan_type: string }>(
    'SELECT plan_type FROM astrology_users WHERE id = $1',
    [userId]
  );
  if (planRes.rows.length > 0) return planRes.rows[0].plan_type || 'free';

  const coreUser = await db.query<{ id: string; full_name: string; email: string; password_hash: string }>(
    'SELECT id, full_name, email, password_hash FROM users WHERE id = $1',
    [userId]
  );
  if (!coreUser.rows[0]) return null;

  const u = coreUser.rows[0];
  await db.query(
    `INSERT INTO astrology_users (id, name, email, password_hash, plan_type)
     VALUES ($1, $2, $3, $4, 'free')
     ON CONFLICT (id) DO NOTHING
     ON CONFLICT (email) DO UPDATE SET id = EXCLUDED.id`,
    [u.id, u.full_name, u.email.toLowerCase(), u.password_hash]
  );
  return 'free';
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
  const apiKey = c.req.header('x-api-key');
  const authHeader = c.req.header('Authorization');

  let authCtx: AstrologyAuthContext;

  if (apiKey) {
    const keyRes = await db.query<ApiKeyRow>(
      `SELECT ak.id, ak.user_id, ak.status, u.plan_type
         FROM astrology_api_keys ak
         JOIN astrology_users u ON ak.user_id = u.id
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
    authCtx = { userId: keyRow.user_id, planType: keyRow.plan_type || 'free', apiKeyId: keyRow.id, source: 'api' };
  } else if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const payload = CryptoEngine.verifyAccessToken(token);
      const planType = await resolvePlanType(payload.userId);
      if (!planType) {
        return c.json(
          { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: user no longer exists' } },
          401
        );
      }
      authCtx = {
        userId: payload.userId,
        planType,
        apiKeyId: null,
        source: 'dashboard',
      };
    } catch {
      return c.json(
        { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: invalid or expired JWT token' } },
        401
      );
    }
  } else {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_CREDENTIALS',
          message:
            'Unauthorized: Missing credentials. Provide an x-api-key header for API access or Authorization Bearer token for Dashboard access.',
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
    const planType = await resolvePlanType(payload.userId);
    if (!planType) {
      return c.json(
        { success: false, error: { code: 'INVALID_TOKEN', message: 'Unauthorized: user no longer exists' } },
        401
      );
    }
    c.set('astrologyAuth', {
      userId: payload.userId,
      planType,
      apiKeyId: null,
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
