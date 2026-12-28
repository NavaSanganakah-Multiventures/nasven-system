/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Sankranti / Lal Kitab / Mandochch / Numerology Controllers
 */

import { Context } from 'hono';
import { calculateSankranti, SankrantiInput } from './sankranti.service';
import { calculateLalKitab, LalKitabInput } from './lalkitab.service';
import { calculateMandochch, MandochchInput } from './mandochch.service';
import { calculateNumerology, NumerologyInput } from './numerology.service';
import {
  ok,
  fail,
  logCalculation,
  logHistory,
  parseJsonBody,
  hasFiniteOptionalNumericFields,
  runCalculation,
  unexpectedCalculationFailure,
} from './controller-utils';

export class SankrantiController {
  public static async calculate(c: Context) {
    try {
      const body = await parseJsonBody<SankrantiInput>(c);
      if (body.year === undefined || body.rashiIndex === undefined) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters: year and rashiIndex (0-11).', 400);
      }
      // A non-numeric year previously crashed the search loop's error mapping
      // (global 500); rashiIndex stays service-validated with its 404 path.
      if (!hasFiniteOptionalNumericFields(body, ['year'])) {
        return fail(c, 'INVALID_INPUT', 'Invalid numeric parameters: year must be a number.', 400);
      }
      const result = calculateSankranti(body);
      logCalculation(c, '/api/v1/astrology/sankranti', body);
      logHistory('/api/v1/astrology/sankranti', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      const isNotFound = typeof err?.message === 'string' && err.message.includes('Could not find');
      return unexpectedCalculationFailure(c, err, 'SANKRANTI_SEARCH_FAILED', isNotFound ? 404 : 400);
    }
  }
}

export class LalKitabController {
  public static async calculate(c: Context) {
    return runCalculation<LalKitabInput, ReturnType<typeof calculateLalKitab>>(c, {
      endpoint: '/api/v1/astrology/lalkitab',
      errorCode: 'LALKITAB_CALCULATION_FAILED',
      errorStatus: 400,
      compute: (body) => calculateLalKitab(body),
    });
  }
}

export class MandochchController {
  public static async calculate(c: Context) {
    return runCalculation<MandochchInput, ReturnType<typeof calculateMandochch>>(c, {
      endpoint: '/api/v1/astrology/mandochch',
      errorCode: 'MANDOCHCH_CALCULATION_FAILED',
      errorStatus: 400,
      compute: (body) => calculateMandochch(body),
    });
  }
}

export class NumerologyController {
  public static async calculate(c: Context) {
    return runCalculation<NumerologyInput, ReturnType<typeof calculateNumerology>>(c, {
      endpoint: '/api/v1/astrology/numerology',
      errorCode: 'NUMEROLOGY_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      // Numerology digit handling tolerates non-numeric strings by design
      // (safeDigitString), so only the historical missing-field rule applies.
      requiredTruthyOnly: true,
      compute: (body) => calculateNumerology(body),
    });
  }
}
