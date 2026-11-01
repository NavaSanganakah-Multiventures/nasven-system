/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Panchang / Ashtakvarga / Shadbala / Bhavachalit Controllers
 */

import { Context } from 'hono';
import { calculatePanchang, PanchangInput } from './panchang.service';
import { calculateAshtakvarga, AshtakvargaInput } from './ashtakvarga.service';
import { calculateShadbala, ShadbalaInput } from './shadbala.service';
import { calculateBhavachalit, BhavachalitInput } from './bhavachalit.service';
import { ok, fail, logCalculation, logHistory } from './controller-utils';

export class PanchangController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as PanchangInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculatePanchang(body);
      logCalculation(c, '/api/v1/astrology/panchang', body);
      logHistory('/api/v1/astrology/panchang', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'PANCHANG_CALCULATION_FAILED', err.message, 500);
    }
  }
}

export class AshtakvargaController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as AshtakvargaInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing date parameters', 400);
      }
      const result = calculateAshtakvarga(body);
      logCalculation(c, '/api/v1/astrology/ashtakvarga', body);
      logHistory('/api/v1/astrology/ashtakvarga', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'ASHTAKVARGA_CALCULATION_FAILED', err.message, 500);
    }
  }
}

export class ShadbalaController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as ShadbalaInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing date parameters', 400);
      }
      const result = calculateShadbala(body);
      logCalculation(c, '/api/v1/astrology/shadbala', body);
      logHistory('/api/v1/astrology/shadbala', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'SHADBALA_CALCULATION_FAILED', err.message, 500);
    }
  }
}

export class BhavachalitController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as BhavachalitInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing date parameters', 400);
      }
      const result = calculateBhavachalit(body);
      logCalculation(c, '/api/v1/astrology/bhavachalit', body);
      logHistory('/api/v1/astrology/bhavachalit', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'BHAVACHALIT_CALCULATION_FAILED', err.message, 500);
    }
  }
}