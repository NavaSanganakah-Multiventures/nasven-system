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
import { logger, sanitizeLogError } from '../../core/observability/logger';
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
                (COALESCE(r.amount_paise, a.price_inr * 100) / 100.0) AS price_inr,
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

      // node-pg returns NUMERIC/BIGINT as strings. The Flutter client (and the
      // web client) expect numbers, so normalise every numeric column here.
      const plans = res.rows.map((row: Record<string, unknown>) => ({
        ...row,
        price_inr: Number(row.price_inr),
        amount_paise: Number(row.amount_paise),
        dashboard_limit: Number(row.dashboard_limit),
        api_limit: Number(row.api_limit),
        interval_count:
          row.interval_count === null || row.interval_count === undefined
            ? null
            : Number(row.interval_count),
      }));

      return c.json({
        success: true,
        data: {
          plans,
          gateways: { razorpay: razorpayReady, zoho: zohoReady },
        },
      });
    } catch (err) {
      logger.error('astrology.plans_list_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'PLANS_FAILED', message: 'Plans are temporarily unavailable.' } },
        500
      );
    }
  }
}
