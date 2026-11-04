/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Advanced Muhurta & Choghadiya Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { ok, fail, logCalculation, logHistory } from './controller-utils';
import {
  calculateAdvancedMuhurtaService,
  MuhurtaAdvancedInput,
} from './muhurat-advanced.service';

export class MuhurtaAdvancedController {
  public static async advanced(c: Context) {
    try {
      const body = (await c.req.json()) as MuhurtaAdvancedInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters (year, month, day).', 400);
      }
      const result = calculateAdvancedMuhurtaService(body);
      logCalculation(c, '/api/v1/astrology/muhurat/advanced', body);
      logHistory('/api/v1/astrology/muhurat/advanced', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'MUHURTA_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async choghadiya(c: Context) {
    try {
      const body = (await c.req.json()) as MuhurtaAdvancedInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters (year, month, day).', 400);
      }
      const full = calculateAdvancedMuhurtaService(body);
      const result = {
        date: full.date,
        sunrise: full.sunrise,
        sunset: full.sunset,
        dayChoghadiya: full.dayChoghadiya,
        nightChoghadiya: full.nightChoghadiya,
      };
      logCalculation(c, '/api/v1/astrology/muhurat/choghadiya', body);
      logHistory('/api/v1/astrology/muhurat/choghadiya', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'CHOGHADIYA_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async timings(c: Context) {
    try {
      const body = (await c.req.json()) as MuhurtaAdvancedInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters (year, month, day).', 400);
      }
      const full = calculateAdvancedMuhurtaService(body);
      const result = {
        date: full.date,
        sunrise: full.sunrise,
        sunset: full.sunset,
        timings: full.timings,
      };
      logCalculation(c, '/api/v1/astrology/muhurat/timings', body);
      logHistory('/api/v1/astrology/muhurat/timings', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'TIMINGS_CALCULATION_FAILED', err.message, 500);
    }
  }
}
