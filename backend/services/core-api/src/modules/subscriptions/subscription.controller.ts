/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant Subscriptions & Entitlements Controller
 * Public Plans Catalog, Entitlements Discovery & Self-Service Upgrade
 * Sub-250 Lines Modular Architecture
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { MailerService } from '../../core/email/mailer.service';

/** GST rate applied to 100% digital NASVEN subscription services. */
const GST_RATE = 0.18;

export class SubscriptionController {
  public static async listPublicPlans(c: Context) {
    const scope = c.req.query('scope');
    try {
      let query = 'SELECT * FROM subscription_plans WHERE is_active = TRUE AND is_public = TRUE';
      const params: any[] = [];
      if (scope) {
        params.push(scope.toUpperCase());
        query += ` AND (module_scope = $${params.length} OR module_scope = 'ALL_IN_ONE')`;
      }
      query += ' ORDER BY sort_order ASC';
      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, plans: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_PLANS_FAILED', message: err.message } }, 500);
    }
  }

  public static async getMyEntitlements(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;

    try {
      const subRes = await db.query(
        `SELECT s.*, p.name AS plan_name, p.slug AS plan_slug, p.module_scope,
                p.max_users, p.max_storage_mb, p.features AS plan_features
         FROM organization_subscriptions s
         JOIN subscription_plans p ON s.plan_id = p.plan_id
         WHERE s.org_id = $1 AND s.status = 'ACTIVE'
         ORDER BY s.created_at DESC, s.id DESC
         LIMIT 1`,
        [orgId]
      );

      let planInfo = subRes.rows[0];
      if (!planInfo) {
        const freeRes = await db.query(
          `SELECT * FROM subscription_plans
           WHERE slug = 'vedic-community-free' AND is_active = TRUE
           LIMIT 1`
        );
        const defaultFree = freeRes.rows[0] || {};
        planInfo = {
          plan_name: defaultFree.name || 'Vedic Community (Free)',
          plan_slug: defaultFree.slug || 'vedic-community-free',
          status: 'ACTIVE',
          max_users: defaultFree.max_users || 2,
          plan_features: defaultFree.features || {},
          custom_features_override: {},
        };
      }

      // Merge custom feature overrides
      const effectiveFeatures = {
        ...(planInfo.plan_features || {}),
        ...(planInfo.custom_features_override || {}),
      };

      const featureKeys = Object.entries(effectiveFeatures)
        .filter(([_, enabled]) => Boolean(enabled))
        .map(([k]) => k);

      // Phase D1: Core quota counts the organization_members mesh only. The
      // retired LMS tables are never queried. The `students`/`courses` keys stay
      // as unlimited compatibility shims until the backend LMS module is
      // retired in D3.
      const memberCountRes = await db.query(
        'SELECT COUNT(*) FROM organization_members WHERE org_id = $1 AND is_active = TRUE',
        [orgId]
      );
      const usersUsed = Number(memberCountRes.rows[0].count);
      const usersMax = Number(planInfo.max_users);

      const retiredLmsQuota = { used: 0, max: -1, unlimited: true, retired: true };

      return c.json({
        success: true,
        data: {
          planName: planInfo.plan_name,
          planSlug: planInfo.plan_slug,
          status: planInfo.status,
          currentPeriodEnd: planInfo.current_period_end || null,
          features: effectiveFeatures,
          effectiveFeatures: featureKeys,
          quotas: {
            users: { used: usersUsed, max: usersMax, unlimited: usersMax === -1 },
            students: retiredLmsQuota,
            courses: retiredLmsQuota,
          },
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_ENTITLEMENTS_FAILED', message: err.message } }, 500);
    }
  }

  public static async subscribe(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const b = await c.req.json<Record<string, any>>();

    if (!b.planId && !b.planSlug) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'planId or planSlug required' } }, 400);
    }

    try {
      // SaaS policy: only VERIFIED organizations may take paid plans.
      const orgRes = await db.query('SELECT verification_status FROM organizations WHERE id = $1', [orgId]);
      const org = orgRes.rows[0];
      if (org && org.verification_status !== 'VERIFIED') {
        return c.json(
          {
            success: false,
            error: {
              code: 'ORG_NOT_VERIFIED',
              message: 'Paid plans require organization verification. Please contact NASVEN support.',
            },
          },
          403
        );
      }
      const planRes = await db.query(
        'SELECT * FROM subscription_plans WHERE (plan_id = $1 OR slug = $1) AND is_active = TRUE',
        [b.planId || b.planSlug]
      );
      if (planRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found or inactive' } }, 404);
      }
      const plan = planRes.rows[0];

      const cycle = (b.billingCycle || 'MONTHLY').toUpperCase();
      const amount = cycle === 'YEARLY' ? plan.price_yearly : plan.price_monthly;
      const subtotal = Number(amount || 0);
      const orderId = typeof b.razorpayOrderId === 'string' ? b.razorpayOrderId.trim() : '';
      const needsPaidOrder = subtotal > 0 && !user?.isSuperAdmin;
      const payErr = () =>
        c.json({ success: false, error: { code: 'PAYMENT_REQUIRED', message: 'Paid subscription plans require an unconsumed verified payment order covering the plan amount.' } }, 402);
      if (needsPaidOrder && !orderId) return payErr();

      const periodEnd = new Date(Date.now() + (cycle === 'YEARLY' ? 365 : 30) * 24 * 60 * 60 * 1000);
      const runAtomic = <T>(fn: (q: typeof db.query) => Promise<T>) =>
        db.isMock ? fn(db.query.bind(db)) : db.transaction(fn);

      const subRes = await runAtomic(async (q) => {
        if (needsPaidOrder) {
          const duePaise = Math.round(subtotal * 100);
          const orderCheck = await q(
            `UPDATE razorpay_orders
                SET notes = COALESCE(notes, '{}'::jsonb) || jsonb_build_object('consumed_for_plan', $3::text),
                    updated_at = CURRENT_TIMESTAMP
              WHERE org_id = $1 AND razorpay_order_id = $2 AND status = 'PAID'
                AND amount_paise >= $4 AND NOT (COALESCE(notes, '{}'::jsonb) ? 'consumed_for_plan')
                AND (plan_code IS NULL OR plan_code = $3)
              RETURNING id`,
            [orgId, orderId, plan.plan_id, duePaise]
          );
          if (orderCheck.rows.length === 0) return null;
        }
        return q(
          `INSERT INTO organization_subscriptions (
             org_id, plan_id, status, billing_cycle, current_period_end
           ) VALUES ($1, $2, 'ACTIVE', $3, $4)
           ON CONFLICT (org_id, plan_id) DO UPDATE SET
             status = 'ACTIVE',
             billing_cycle = EXCLUDED.billing_cycle,
             current_period_end = EXCLUDED.current_period_end,
             updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [orgId, plan.plan_id, cycle, periodEnd]
        );
      });

      if (!subRes) return payErr();

      // Phase D1: subscription receipts live in the Core billing ledger, not Books.
      const invoiceNo = `INV-SUB-${Date.now().toString().slice(-6)}`;
      const taxAmount = Number((subtotal * GST_RATE).toFixed(2));
      const totalAmount = Number((subtotal + taxAmount).toFixed(2));
      const lineItems = JSON.stringify([
        { description: `NASVEN ${plan.name} Plan (${cycle})`, qty: 1, unitPrice: subtotal }
      ]);
      await db.query(
        `INSERT INTO billing_invoices (
           org_id, invoice_number, customer_name, customer_email,
           subtotal_amount, total_amount, tax_amount, paid_amount,
           status, line_items, source_module, source_ref_id,
           paid_at, payment_method
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $6, 'PAID', $8::jsonb, 'subscriptions', $9, CURRENT_TIMESTAMP, 'ONLINE')
         ON CONFLICT (org_id, invoice_number) DO NOTHING`,
        [orgId, invoiceNo, user?.fullName || 'Sovereign Tenant', user?.email || null, subtotal, totalAmount, taxAmount, lineItems, subRes.rows[0].id]
      ).catch((e: any) => {
        console.warn(`[SUB-INVOICE-WARN] Failed to insert Core billing invoice: ${e.message}`);
      });

      // Dispatch System Email Confirmation
      if (user?.email) {
        await MailerService.sendSubscriptionReceiptEmail(user.email, plan.name, String(totalAmount), invoiceNo).catch((e) => {
          console.warn(`[SUB-MAIL-WARN] Failed to send subscription receipt: ${e.message}`);
        });
      }

      return c.json({
        success: true,
        message: `Successfully subscribed to ${plan.name}`,
        data: {
          subscription: subRes.rows[0],
          subscriptionId: subRes.rows[0].id,
          invoiceNumber: invoiceNo,
          amountPaid: totalAmount,
          validUntil: periodEnd,
        },
      }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SUBSCRIBE_FAILED', message: err.message } }, 500);
    }
  }
}
