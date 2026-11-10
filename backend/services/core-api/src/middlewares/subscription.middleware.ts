/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Subscription & Feature Gate Middleware
 * Dynamic Plan Entitlements & Quota Protection (Free vs Paid)
 * Sub-250 Lines Modular Architecture
 */

import { Context, Next } from 'hono';
import { db } from '../core/db/pool';
import { publicErrorMessage } from '../core/http/error-response';

export function featureGate(featureKey: string, moduleScope = 'LMS') {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;

    // Superadmin and Master Platform Organization bypass gating
    if (user?.isSuperAdmin || orgId === '00000000-0000-0000-0000-000000000001') {
      return next();
    }

    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Organization context required' } }, 401);
    }

    try {
      const subRes = await db.query(
        `SELECT s.*, p.slug AS plan_slug, p.name AS plan_name, p.module_scope, p.features
         FROM organization_subscriptions s
         JOIN subscription_plans p ON s.plan_id = p.plan_id
         WHERE s.org_id = $1 AND s.status IN ('ACTIVE', 'TRIAL')
           AND (p.module_scope = $2 OR p.module_scope = 'ALL_IN_ONE')
         LIMIT 1`,
        [orgId, moduleScope]
      );

      let isAllowed = false;
      let planName = 'Free Community';

      if (subRes.rows.length > 0) {
        const sub = subRes.rows[0];
        planName = sub.plan_name;

        // 1. Check Custom Override first (Custom negotiated add-on)
        const overrides = sub.custom_features_override || {};
        if (overrides[featureKey] !== undefined) {
          isAllowed = Boolean(overrides[featureKey]);
        } else {
          // 2. Check Plan Features JSONB
          const planFeatures = sub.features || {};
          isAllowed = Boolean(planFeatures[featureKey]);
        }
      } else {
        // Fallback: Check if feature is enabled in default Free Plan
        const freeRes = await db.query(
          `SELECT features FROM subscription_plans WHERE slug = 'lms-community-free' LIMIT 1`
        );
        const freeFeatures = freeRes.rows[0]?.features || {};
        isAllowed = Boolean(freeFeatures[featureKey]);
      }

      if (!isAllowed) {
        return c.json(
          {
            success: false,
            error: {
              code: 'UPGRADE_REQUIRED',
              message: `The feature '${featureKey}' is not included in your current subscription plan (${planName}). Please upgrade to unlock this feature.`,
              feature: featureKey,
              currentPlan: planName,
              upgradeUrl: 'https://nasven.com/pricing',
            },
          },
          403
        );
      }

      return next();
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FEATURE_GATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  };
}

export function quotaGuard(quotaType: 'students' | 'courses' | 'users') {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;

    if (user?.isSuperAdmin || orgId === '00000000-0000-0000-0000-000000000001') {
      return next();
    }

    try {
      const subRes = await db.query(
        `SELECT p.max_students, p.max_courses, p.max_users, p.name AS plan_name
         FROM organization_subscriptions s
         JOIN subscription_plans p ON s.plan_id = p.plan_id
         WHERE s.org_id = $1 AND s.status IN ('ACTIVE', 'TRIAL')
         LIMIT 1`,
        [orgId]
      );

      const plan = subRes.rows[0] || { max_students: 50, max_courses: 2, max_users: 2, plan_name: 'Community Free' };
      let maxLimit = -1;
      let currentUsage = 0;

      if (quotaType === 'students') {
        maxLimit = Number(plan.max_students);
        if (maxLimit !== -1) {
          const countRes = await db.query('SELECT COUNT(*) FROM lms_scholar_register WHERE org_id = $1 AND status = \'STUDYING\'', [orgId]);
          currentUsage = Number(countRes.rows[0].count);
        }
      } else if (quotaType === 'courses') {
        maxLimit = Number(plan.max_courses);
        if (maxLimit !== -1) {
          const countRes = await db.query('SELECT COUNT(*) FROM lms_courses WHERE org_id = $1', [orgId]);
          currentUsage = Number(countRes.rows[0].count);
        }
      }

      if (maxLimit !== -1 && currentUsage >= maxLimit) {
        return c.json(
          {
            success: false,
            error: {
              code: 'QUOTA_EXCEEDED',
              message: `You have reached the maximum allowed limit of ${maxLimit} ${quotaType} on your ${plan.plan_name} plan. Please upgrade your subscription to add more.`,
              quotaType,
              currentUsage,
              maxLimit,
              upgradeUrl: 'https://nasven.com/pricing',
            },
          },
          403
        );
      }

      return next();
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUOTA_CHECK_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  };
}

