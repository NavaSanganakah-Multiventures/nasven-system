/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin Dynamic Subscription Plans Management Controller
 * 100% Dynamic Plan CRUD & Custom Overrides (Zero Hardcoded Plans)
 * Sub-250 Lines Modular Architecture
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

function normalizeFeatures(f: any): Record<string, boolean> {
  if (!f) return {};
  if (Array.isArray(f)) {
    const obj: Record<string, boolean> = {};
    for (const item of f) {
      if (typeof item === 'string') obj[item] = true;
    }
    return obj;
  }
  if (typeof f === 'object') return f;
  return {};
}

export class PlansAdminController {
  public static async listAllPlans(c: Context) {
    try {
      const res = await db.query(`
        SELECT p.*, COUNT(s.id)::int AS active_subscribers
        FROM subscription_plans p
        LEFT JOIN organization_subscriptions s ON p.plan_id = s.plan_id AND s.status = 'ACTIVE'
        GROUP BY p.plan_id
        ORDER BY p.sort_order ASC, p.created_at DESC
      `);
      return c.json({ success: true, data: { total: res.rows.length, plans: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_PLANS_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createPlan(c: Context) {
    const b = await c.req.json();
    const name = b.name || b.planName;
    const slug = (b.slug || b.planCode || '').toLowerCase().trim();

    if (!name || !slug) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'name/planName and slug/planCode required' } }, 400);
    }

    const planId = b.planId || `plan_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const moduleScope = (b.moduleScope || 'LMS').toUpperCase();
    const priceMonthly = b.priceMonthly !== undefined ? Number(b.priceMonthly) : (b.price !== undefined ? Number(b.price) : 0);
    const priceYearly = b.priceYearly !== undefined ? Number(b.priceYearly) : (b.price !== undefined ? Number(b.price) * 10 : 0);
    const maxStudents = b.maxStudents !== undefined ? Number(b.maxStudents) : (b.quotas?.max_students !== undefined ? Number(b.quotas.max_students) : 50);
    const maxCourses = b.maxCourses !== undefined ? Number(b.maxCourses) : (b.quotas?.max_courses !== undefined ? Number(b.quotas.max_courses) : 2);
    const maxStorageMb = b.maxStorageMb !== undefined ? Number(b.maxStorageMb) : (b.quotas?.storage_mb !== undefined ? Number(b.quotas.storage_mb) : 1024);
    const features = normalizeFeatures(b.features);

    try {
      const res = await db.query(
        `INSERT INTO subscription_plans (
           plan_id, name, slug, module_scope, description, price_monthly, price_yearly,
           currency, max_users, max_students, max_courses, max_storage_mb, features,
           is_active, is_public, sort_order
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING *`,
        [
          planId, name, slug, moduleScope, b.description || null,
          priceMonthly, priceYearly, b.currency || 'INR',
          Number(b.maxUsers || 5), maxStudents, maxCourses,
          maxStorageMb, JSON.stringify(features),
          b.isActive !== undefined ? Boolean(b.isActive) : true,
          b.isPublic !== undefined ? Boolean(b.isPublic) : true,
          Number(b.sortOrder || 0),
        ]
      );
      const row = res.rows[0];
      return c.json({ success: true, data: { ...row, id: planId, plan_id: planId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_PLAN_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getPlan(c: Context) {
    const planId = c.req.param('plan_id');
    try {
      const res = await db.query('SELECT * FROM subscription_plans WHERE plan_id = $1 OR slug = $1', [planId]);
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_PLAN_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updatePlan(c: Context) {
    const planId = c.req.param('plan_id');
    const b = await c.req.json();
    const priceMonthly = b.priceMonthly !== undefined ? Number(b.priceMonthly) : (b.price !== undefined ? Number(b.price) : null);
    const priceYearly = b.priceYearly !== undefined ? Number(b.priceYearly) : null;
    const maxStudents = b.maxStudents !== undefined ? Number(b.maxStudents) : (b.quotas?.max_students !== undefined ? Number(b.quotas.max_students) : null);
    const maxCourses = b.maxCourses !== undefined ? Number(b.maxCourses) : (b.quotas?.max_courses !== undefined ? Number(b.quotas.max_courses) : null);
    const features = b.features !== undefined ? normalizeFeatures(b.features) : null;

    try {
      const res = await db.query(
        `UPDATE subscription_plans SET
           name = COALESCE($1, name),
           description = COALESCE($2, description),
           price_monthly = COALESCE($3, price_monthly),
           price_yearly = COALESCE($4, price_yearly),
           max_students = COALESCE($5, max_students),
           max_courses = COALESCE($6, max_courses),
           features = CASE WHEN $7::jsonb IS NOT NULL THEN $7::jsonb ELSE features END,
           is_active = COALESCE($8, is_active),
           is_public = COALESCE($9, is_public),
           sort_order = COALESCE($10, sort_order),
           updated_at = CURRENT_TIMESTAMP
         WHERE plan_id = $11 OR slug = $11
         RETURNING *`,
        [
          b.name || b.planName, b.description, priceMonthly,
          priceYearly, maxStudents, maxCourses,
          features ? JSON.stringify(features) : null,
          b.isActive !== undefined ? Boolean(b.isActive) : null,
          b.isPublic !== undefined ? Boolean(b.isPublic) : null,
          b.sortOrder !== undefined ? Number(b.sortOrder) : null,
          planId,
        ]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found' } }, 404);
      }
      const row = res.rows[0];
      return c.json({ success: true, data: { ...row, id: row.plan_id, price: row.price_monthly } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_PLAN_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async deletePlan(c: Context) {
    const planId = c.req.param('plan_id');
    try {
      const res = await db.query(
        'UPDATE subscription_plans SET is_active = FALSE, is_public = FALSE, updated_at = CURRENT_TIMESTAMP WHERE plan_id = $1 OR slug = $1 RETURNING *',
        [planId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found' } }, 404);
      }
      return c.json({ success: true, message: 'Plan deactivated successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_PLAN_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async assignPlanToOrg(c: Context) {
    const b = await c.req.json();
    if (!b.orgId || !b.planId) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'orgId and planId required' } }, 400);
    }

    try {
      const planRes = await db.query('SELECT * FROM subscription_plans WHERE plan_id = $1 OR slug = $1', [b.planId]);
      if (planRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found' } }, 404);
      }
      const plan = planRes.rows[0];

      const res = await db.query(
        `INSERT INTO organization_subscriptions (
           org_id, plan_id, status, billing_cycle, current_period_end, custom_features_override
         ) VALUES ($1, $2, 'ACTIVE', $3, $4, $5)
         ON CONFLICT (org_id, plan_id) DO UPDATE SET
           status = 'ACTIVE',
           billing_cycle = EXCLUDED.billing_cycle,
           current_period_end = EXCLUDED.current_period_end,
           custom_features_override = EXCLUDED.custom_features_override,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          b.orgId, plan.plan_id, b.billingCycle || 'MONTHLY',
          b.periodEnd || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          JSON.stringify(normalizeFeatures(b.customOverrides || b.customFeaturesOverride)),
        ]
      );
      return c.json({ success: true, message: `Plan ${plan.name} assigned to organization`, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ASSIGN_PLAN_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
