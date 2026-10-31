/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Subscription Quota Enforcement Service
 * Checks plan quotas (users/courses/students) before write operations.
 * Free plan fallback applies when no ACTIVE subscription exists.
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
  name: 'Community Gurukul (Free)',
  maxUsers: 2,
  maxCourses: 2,
  maxStudents: 50,
};

/** Resolves the org's ACTIVE subscription plan (fallback: community free). */
async function resolvePlan(orgId: string) {
  const res = await db.query(
    `SELECT p.name AS plan_name, p.max_users, p.max_courses, p.max_students
     FROM organization_subscriptions s
     JOIN subscription_plans p ON s.plan_id = p.plan_id
     WHERE s.org_id = $1 AND s.status = 'ACTIVE'
     LIMIT 1`,
    [orgId]
  );
  const row = res.rows[0];
  if (!row) {
    return {
      planName: FREE_PLAN.name,
      maxUsers: FREE_PLAN.maxUsers,
      maxCourses: FREE_PLAN.maxCourses,
      maxStudents: FREE_PLAN.maxStudents,
    };
  }
  return {
    planName: row.plan_name,
    maxUsers: Number(row.max_users),
    maxCourses: Number(row.max_courses),
    maxStudents: Number(row.max_students),
  };
}

/**
 * Checks whether adding one more of `kind` would exceed the org's plan quota.
 * Returns { allowed, used, max, unlimited, planName } — HTTP layer decides the
 * error response (402 Payment Required style).
 */
export async function checkQuota(
  orgId: string,
  kind: 'users' | 'courses' | 'students'
): Promise<QuotaCheckResult> {
  const plan = await resolvePlan(orgId);

  let used = 0;
  if (kind === 'users') {
    const r = await db.query(
      'SELECT COUNT(*) FROM organization_members WHERE org_id = $1 AND is_active = TRUE',
      [orgId]
    );
    used = Number(r.rows[0].count);
  } else if (kind === 'courses') {
    const r = await db.query('SELECT COUNT(*) FROM lms_courses WHERE org_id = $1::text', [orgId]);
    used = Number(r.rows[0].count);
  } else {
    const r = await db.query(
      "SELECT COUNT(*) FROM lms_scholar_register WHERE org_id = $1::text AND status = 'STUDYING'",
      [orgId]
    );
    used = Number(r.rows[0].count);
  }

  const max = kind === 'users' ? plan.maxUsers : kind === 'courses' ? plan.maxCourses : plan.maxStudents;
  const unlimited = max === -1;

  return {
    allowed: unlimited || used < max,
    quotaKey: kind,
    used,
    max,
    unlimited,
    planName: plan.planName,
  };
}

/** Human-readable Hindi message for quota rejections. */
export function quotaExceededMessage(result: QuotaCheckResult, itemLabel: string): string {
  return `${itemLabel} की सीमा पूर्ण हो गई है (${result.used}/${result.max}) — "${result.planName}" प्लान में यह सीमा है। कृपया उच्च प्लान में अपग्रेड करें।`;
}

/**
 * Enforces the org's plan quota for a write operation.
 * Returns a Hono JSON error response when exceeded, else null.
 */
export async function enforceQuota(
  c: Context,
  orgId: string,
  kind: 'users' | 'courses' | 'students',
  itemLabel: string
) {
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