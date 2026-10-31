/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Astro Controller (planetary positions)
 */

import { Context } from 'hono';
import { calculateAstro, AstroInput } from './astro.service';
import { ok, fail, logCalculation, logHistory } from './controller-utils';

export class AstroController {
  public static async positions(c: Context) {
    try {
      const body = (await c.req.json()) as AstroInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateAstro(body);
      logCalculation(c, '/api/v1/astrology/astro', body);
      logHistory('/api/v1/astrology/astro', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'ASTRO_CALCULATION_FAILED', err.message, 500);
    }
  }
}