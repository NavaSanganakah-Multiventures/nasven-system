/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Dasha Controller (Vimshottari / Ashtottari / Yogini)
 */

import { Context } from 'hono';
import { calculateDasha, DashaInput, DashaSystemKey } from './dasha.service';
import { ok, fail, logCalculation, logHistory } from './controller-utils';

export class DashaController {
  private static async handle(c: Context, systemKey: DashaSystemKey, endpoint: string) {
    try {
      const body = (await c.req.json()) as DashaInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateDasha(body, systemKey);
      logCalculation(c, endpoint, body);
      logHistory(endpoint, body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'DASHA_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static vimshottari(c: Context) {
    return DashaController.handle(c, 'vimshottari', '/api/v1/astrology/dasha');
  }

  public static ashtottari(c: Context) {
    return DashaController.handle(c, 'ashtottari', '/api/v1/astrology/dasha/ashtottari');
  }

  public static yogini(c: Context) {
    return DashaController.handle(c, 'yogini', '/api/v1/astrology/dasha/yogini');
  }
}