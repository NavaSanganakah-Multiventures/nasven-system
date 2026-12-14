/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Plan resolution & quota enforcement
 * (extracted from astrology-auth.middleware.ts for Rule 12; the middleware
 * keeps its public export surface and delegates here).
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { apiKeyLast4, generateApiKey, hashApiKey } from './usage.service';
import type { AstrologyAuthContext } from './astrology-auth.middleware';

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
export function tokenFailure(error: unknown): { code: string; message: string } {
  const expired = error instanceof Error && error.name === 'TokenExpiredError';
  return expired
    ? { code: 'TOKEN_EXPIRED', message: 'Access token has expired. Please log in again.' }
    : { code: 'INVALID_TOKEN', message: 'Access token is invalid or corrupted.' };
}

interface UserPlanInfo {
  planType: string;
  apiKeyId: string | null;
}

export async function resolvePlanInfo(userId: string): Promise<UserPlanInfo | null> {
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

export async function enforceQuota(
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
