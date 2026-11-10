/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Plans Controller (public subscription plans)
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class AstrologyPlansController {
  public static async list(c: Context) {
    try {
      const res = await db.query(
        'SELECT name, dashboard_limit, api_limit, price_inr FROM astrology_plans ORDER BY price_inr ASC'
      );
      if (res.rows.length === 0) {
        return c.json(
          { success: false, error: { code: 'NO_PLANS', message: 'No plans found' } },
          404
        );
      }
      return c.json({ success: true, data: { plans: res.rows } });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'PLANS_FAILED', message: publicErrorMessage(err) } },
        500
      );
    }
  }
}