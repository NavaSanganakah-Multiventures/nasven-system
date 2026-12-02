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
      const params: any[] = [orgId];
      let subQuery = `SELECT s.*, p.slug AS plan_slug, p.name AS plan_name, p.module_scope, p.features
         FROM organization_subscriptions s
         JOIN subscription_plans p ON s.plan_id = p.plan_id
         WHERE s.org_id = $1 AND s.status IN ('ACTIVE', 'TRIAL')`;

      // Feature gates are org-wide by default. A caller may still narrow the
      // lookup to one module scope; ALL_IN_ONE plans always satisfy it.
      if (moduleScope) {
        params.push(moduleScope);
        subQuery += ` AND (p.module_scope = $${params.length} OR p.module_scope = 'ALL_IN_ONE')`;
      }

      // Deterministic pick: the newest active subscription wins if an org has
      // more than one (for example during a plan migration window).
      subQuery += ' ORDER BY s.created_at DESC, s.id DESC LIMIT 1';
      const subRes = await db.query(subQuery, params);

      let isAllowed = false;
      let planName = 'Vedic Community (Free)';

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
        // Fallback: the approved free plan slug from migration 0059. Pinning
        // the slug keeps gating stable if another zero-price plan is added.
        const freeRes = await db.query(
          `SELECT features FROM subscription_plans
           WHERE slug = 'vedic-community-free' AND is_active = TRUE
           LIMIT 1`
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
