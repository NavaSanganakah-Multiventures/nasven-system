/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Subscription & Feature Gate Middleware
 * Dynamic Plan Entitlements & Quota Protection (Free vs Paid)
 * Sub-250 Lines Modular Architecture
 */

import { Context, Next } from 'hono';
import { db } from '../core/db/pool';

export function featureGate(featureKey: string, moduleScope?: string) {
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
      // Phase D1: no default LMS scope. Core features are gated by plan flags
      // across every retained module; an explicit scope is still supported.
      const scopeFilter = moduleScope
        ? "AND (p.module_scope = $2 OR p.module_scope = 'ALL_IN_ONE')"
        : '';
      const subRes = await db.query(
        `SELECT s.custom_features_override, p.name AS plan_name, p.features
         FROM organization_subscriptions s
         JOIN subscription_plans p ON s.plan_id = p.plan_id
         WHERE s.org_id = $1 AND s.status IN ('ACTIVE', 'TRIAL')
           ${scopeFilter}
         ORDER BY s.created_at ASC`,
        moduleScope ? [orgId, moduleScope] : [orgId]
      );

      let isAllowed = false;
      let planName = 'Free Community';

      if (subRes.rows.length > 0) {
        planName = subRes.rows[0].plan_name;

        // Allow the feature when ANY active plan grants it. Custom override wins
        // over the plan's own feature JSONB for the same plan.
        isAllowed = subRes.rows.some((sub: any) => {
          const overrides = sub.custom_features_override || {};
          if (overrides[featureKey] !== undefined) return Boolean(overrides[featureKey]);
          return Boolean((sub.features || {})[featureKey]);
        });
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
      return c.json({ success: false, error: { code: 'FEATURE_GATE_FAILED', message: err.message } }, 500);
    }
  };
}
