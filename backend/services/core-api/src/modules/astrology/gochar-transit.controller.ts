/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Gochar / Transit / Varga / Ephemeris Controllers
 */

import { Context } from 'hono';
import { calculateGochar, GocharInput } from './gochar.service';
import { calculateTransitEntry, TransitSearchInput } from './transit.service';
import { calculateVargas, VargaInput } from './varga.service';
import { calculateEphemeris, EphemerisInput } from './ephemeris.service';
import { ok, fail, logCalculation, logHistory } from './controller-utils';

export class GocharController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as GocharInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateGochar(body);
      logCalculation(c, '/api/v1/astrology/gochar', body);
      logHistory('/api/v1/astrology/gochar', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'GOCHAR_CALCULATION_FAILED', err.message, 500);
    }
  }
}

export class TransitController {
  private static async handle(c: Context, target: 'rashi' | 'nakshatra', endpoint: string) {
    try {
      const body = (await c.req.json()) as TransitSearchInput;
      const result = calculateTransitEntry(body, target);
      logCalculation(c, endpoint, body);
      logHistory(endpoint, body, result, c);
      return ok(c, result);
    } catch (err: any) {
      const isNotFound = err.message.includes('Could not find');
      return fail(c, 'TRANSIT_SEARCH_FAILED', err.message, isNotFound ? 404 : 400);
    }
  }

  public static rashi(c: Context) {
    return TransitController.handle(c, 'rashi', '/api/v1/astrology/transit/rashi');
  }

  public static nakshatra(c: Context) {
    return TransitController.handle(c, 'nakshatra', '/api/v1/astrology/transit/nakshatra');
  }
}

export class VargaController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as VargaInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters (year, month, day).', 400);
      }
      const result = calculateVargas(body);
      logCalculation(c, '/api/v1/astrology/varga', body);
      logHistory('/api/v1/astrology/varga', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'VARGA_CALCULATION_FAILED', err.message, 500);
    }
  }
}

export class EphemerisController {
  public static async calculate(c: Context) {
    try {
      const body = (await c.req.json()) as EphemerisInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateEphemeris(body);
      logCalculation(c, '/api/v1/astrology/ephemeris', body);
      logHistory('/api/v1/astrology/ephemeris', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'EPHEMERIS_CALCULATION_FAILED', err.message, 500);
    }
  }
}