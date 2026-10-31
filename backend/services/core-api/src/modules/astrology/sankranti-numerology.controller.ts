/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Sankranti / Lal Kitab / Mandochch / Numerology Controllers
 */

import { Context } from 'hono';
import { calculateSankranti, SankrantiInput } from './sankranti.service';
import { calculateLalKitab, LalKitabInput } from './lalkitab.service';
import { calculateMandochch, MandochchInput } from './mandochch.service';
import { calculateNumerology, NumerologyInput } from './numerology.service';
import { ok, fail, logCalculation, logHistory } from './controller-utils';

export class SankrantiController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as SankrantiInput;
      if (body.year === undefined || body.rashiIndex === undefined) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters: year and rashiIndex (0-11).', 400);
      }
      const result = calculateSankranti(body);
      logCalculation(c, '/api/v1/astrology/sankranti', body);
      logHistory('/api/v1/astrology/sankranti', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      const isNotFound = err.message.includes('Could not find');
      return fail(c, 'SANKRANTI_SEARCH_FAILED', err.message, isNotFound ? 404 : 400);
    }
  }
}

export class LalKitabController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as LalKitabInput;
      const result = calculateLalKitab(body);
      logCalculation(c, '/api/v1/astrology/lalkitab', body);
      logHistory('/api/v1/astrology/lalkitab', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'LALKITAB_CALCULATION_FAILED', err.message, 400);
    }
  }
}

export class MandochchController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as MandochchInput;
      const result = calculateMandochch(body);
      logCalculation(c, '/api/v1/astrology/mandochch', body);
      logHistory('/api/v1/astrology/mandochch', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'MANDOCHCH_CALCULATION_FAILED', err.message, 400);
    }
  }
}

export class NumerologyController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as NumerologyInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateNumerology(body);
      logCalculation(c, '/api/v1/astrology/numerology', body);
      logHistory('/api/v1/astrology/numerology', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'NUMEROLOGY_CALCULATION_FAILED', err.message, 500);
    }
  }
}