/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Subscription Quota Enforcement Service — Core members only
 *
 * Phase D1: the retired LMS counts (`lms_courses`, `lms_scholar_register`) are
 * no longer queried. Only the Core `organization_members` mesh is counted.
 * Vedic/Core plans fall back to the Vedic Community (Free) plan when no
 * ACTIVE subscription exists.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';

export interface QuotaCheckResult {
  allowed: boolean;
  quotaKey?: string;
  used: number;
  max: number;
  unlimited: boolean;
  planName: string;
}

const FREE_PLAN = {
  name: 'Vedic Community (Free)',
  maxUsers: 2,
};

/** Resolves the org's ACTIVE subscription plan (fallback: Vedic Community). */
async function resolvePlan(orgId: string) {
  const res = await db.query(
    `SELECT p.name AS plan_name, p.max_users
     FROM organization_subscriptions s
     JOIN subscription_plans p ON s.plan_id = p.plan_id
     WHERE s.org_id = $1 AND s.status = 'ACTIVE'
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT 1`,
    [orgId]
  );
  const row = res.rows[0];
  if (!row) {
    return { planName: FREE_PLAN.name, maxUsers: FREE_PLAN.maxUsers };
  }
  return { planName: row.plan_name, maxUsers: Number(row.max_users) };
}

/**
 * Checks whether adding one more Core member would exceed the org's plan quota.
 * Returns { allowed, used, max, unlimited, planName } — the HTTP layer decides
 * the error response (402 Payment Required style).
 */
export async function checkQuota(orgId: string, kind: 'users'): Promise<QuotaCheckResult> {
  const plan = await resolvePlan(orgId);

  const r = await db.query(
    'SELECT COUNT(*) FROM organization_members WHERE org_id = $1 AND is_active = TRUE',
    [orgId]
  );
  const used = Number(r.rows[0].count);
  const max = plan.maxUsers;

  return {
    allowed: max === -1 || used < max,
    quotaKey: kind,
    used,
    max,
    unlimited: max === -1,
    planName: plan.planName,
  };
}

/** Human-readable Hindi message for quota rejections. */
export function quotaExceededMessage(result: QuotaCheckResult, itemLabel: string): string {
  return `${itemLabel} की सीमा पूर्ण हो गई है (${result.used}/${result.max}) — "${result.planName}" प्लान में यह सीमा है। कृपया उच्च प्लान में अपग्रेड करें।`;
}

/**
 * Enforces the org's Core member quota for a write operation.
 * Returns a Hono JSON error response when exceeded, else null.
 */
export async function enforceQuota(c: Context, orgId: string, kind: 'users', itemLabel: string) {
  const quota = await checkQuota(orgId, kind);
  if (quota.allowed) return null;
  return c.json(
    {
      success: false,
      error: {
        code: 'QUOTA_EXCEEDED',
        quota: quota.quotaKey,
        used: quota.used,
        max: quota.max,
        message: quotaExceededMessage(quota, itemLabel),
      },
    },
    402
  );
}
