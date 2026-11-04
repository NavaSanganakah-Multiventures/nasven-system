/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Jaimini & KP Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { ok, fail, logCalculation, logHistory } from './controller-utils';
import { calculateJaiminiService, JaiminiInput } from './jaimini.service';
import { calculateKpService, KpInput } from './kp.service';

export class JaiminiKpController {
  public static async jaimini(c: Context) {
    try {
      const body = (await c.req.json()) as JaiminiInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateJaiminiService(body);
      logCalculation(c, '/api/v1/astrology/jaimini', body);
      logHistory('/api/v1/astrology/jaimini', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'JAIMINI_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async kp(c: Context) {
    try {
      const body = (await c.req.json()) as KpInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateKpService(body);
      logCalculation(c, '/api/v1/astrology/kp', body);
      logHistory('/api/v1/astrology/kp', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'KP_CALCULATION_FAILED', err.message, 500);
    }
  }
}
