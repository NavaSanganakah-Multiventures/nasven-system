/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Plans Controller (public subscription plans)
 *
 * Limits live in `astrology_plans`; price and Razorpay mapping live in
 * `razorpay_plans`. The two are joined by plan name so no price is ever
 * hardcoded here — the database decides what a plan costs.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { razorpayConfigured } from '../payments/razorpay.client';
import { zohoConfigured } from '../payments/zoho.client';

export class AstrologyPlansController {
  public static async list(c: Context) {
    try {
      const razorpayReady = razorpayConfigured('astrology');
      const zohoReady = zohoConfigured();

      const res = await db.query(
        `SELECT a.name,
                a.dashboard_limit,
                a.api_limit,
                a.price_inr,
                COALESCE(r.amount_paise, a.price_inr * 100) AS amount_paise,
                COALESCE(r.currency, 'INR') AS currency,
                r.plan_code,
                r.period,
                r.interval_count,
                r.description,
                (r.razorpay_plan_id IS NOT NULL) AS razorpay_synced,
                (r.razorpay_plan_id IS NOT NULL OR ($1::boolean AND r.plan_code IS NOT NULL)) AS purchasable
           FROM astrology_plans a
           LEFT JOIN razorpay_plans r
                  ON r.name = a.name AND r.status = 'ACTIVE'
          ORDER BY amount_paise ASC, COALESCE(r.period, '') ASC`,
        [zohoReady]
      );

      if (res.rows.length === 0) {
        return c.json(
          { success: false, error: { code: 'NO_PLANS', message: 'No plans found' } },
          404
        );
      }

      return c.json({
        success: true,
        data: {
          plans: res.rows,
          gateways: { razorpay: razorpayReady, zoho: zohoReady },
        },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'PLANS_FAILED', message: err.message } },
        500
      );
    }
  }
}
