/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Gochar / Transit / Varga / Ephemeris Controllers
 */

import { Context } from 'hono';
import { calculateGochar, GocharInput } from './gochar.service';
import { calculateTransitEntry, TransitSearchInput } from './transit.service';
import { calculateVargas, VargaInput } from './varga.service';
import { calculateEphemeris, EphemerisInput } from './ephemeris.service';
import { runCalculation, STANDARD_OPTIONAL_NUMERIC_FIELDS } from './controller-utils';

export class GocharController {
  public static async calculate(c: Context) {
    return runCalculation<GocharInput, ReturnType<typeof calculateGochar>>(c, {
      endpoint: '/api/v1/astrology/gochar',
      errorCode: 'GOCHAR_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      optionalDateFields: ['targetDate'],
      compute: (body) => calculateGochar(body),
    });
  }
}

export class TransitController {
  private static async handle(c: Context, target: 'rashi' | 'nakshatra', endpoint: string) {
    return runCalculation<TransitSearchInput, ReturnType<typeof calculateTransitEntry>>(c, {
      endpoint,
      errorCode: 'TRANSIT_SEARCH_FAILED',
      // Index fields stay service-validated (their 404/400 mapping is historical);
      // only the numeric date/observer fields that previously crashed the
      // search (global 500) are pre-validated here.
      optionalNumericFields: ['startYear', 'startMonth', 'startDay', 'lat', 'lon'],
      errorStatusFor: (err) =>
        typeof err?.message === 'string' && err.message.includes('Could not find') ? 404 : 400,
      compute: (body) => calculateTransitEntry(body, target),
    });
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
    return runCalculation<VargaInput, ReturnType<typeof calculateVargas>>(c, {
      endpoint: '/api/v1/astrology/varga',
      errorCode: 'VARGA_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      missingMessage: 'Missing required parameters (year, month, day).',
      optionalNumericFields: [...STANDARD_OPTIONAL_NUMERIC_FIELDS, 'lat', 'lon'],
      compute: (body) => calculateVargas(body),
    });
  }
}

export class EphemerisController {
  public static async calculate(c: Context) {
    return runCalculation<EphemerisInput, ReturnType<typeof calculateEphemeris>>(c, {
      endpoint: '/api/v1/astrology/ephemeris',
      errorCode: 'EPHEMERIS_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculateEphemeris(body),
    });
  }
}
