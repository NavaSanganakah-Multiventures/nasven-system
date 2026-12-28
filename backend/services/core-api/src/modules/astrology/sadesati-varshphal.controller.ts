/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Sade Sati, Varshphal & Prashna Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import {
  runCalculation,
  STANDARD_OPTIONAL_NUMERIC_FIELDS,
  ok,
  fail,
  logCalculation,
  logHistory,
  hasFiniteOptionalNumericFields,
  findNumericRangeViolation,
} from './controller-utils';
import { calculateSadeSatiService, SadeSatiInput } from './sadesati.service';
import {
  calculateVarshphalService,
  calculatePrashnaService,
  VarshphalInput,
  PrashnaInput,
} from './varshphal.service';

export class SadesatiVarshphalController {
  public static async sadesati(c: Context) {
    return runCalculation<SadeSatiInput, ReturnType<typeof calculateSadeSatiService>>(c, {
      endpoint: '/api/v1/astrology/sadesati',
      errorCode: 'SADESATI_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: [...STANDARD_OPTIONAL_NUMERIC_FIELDS, 'transitYear'],
      compute: (body) => calculateSadeSatiService(body),
    });
  }

  public static async varshphal(c: Context) {
    return runCalculation<VarshphalInput, ReturnType<typeof calculateVarshphalService>>(c, {
      endpoint: '/api/v1/astrology/varshphal',
      errorCode: 'VARSHPHAL_CALCULATION_FAILED',
      requiredFields: ['birthYear', 'birthMonth', 'birthDay', 'targetYear'],
      missingMessage: 'Missing required parameters (birthYear, birthMonth, birthDay, targetYear).',
      optionalNumericFields: ['birthHour', 'birthMinute', 'latitude', 'longitude', 'timezoneOffset'],
      compute: (body) => calculateVarshphalService(body),
    });
  }

  public static async prashna(c: Context) {
    // Prashna defaults every field to "now" when absent, so an empty/object
    // body legitimately computes; but a missing/malformed JSON body used to
    // crash with a 500 and must stay an honest 400 (primitives keep their
    // historical property-access defaults, normalized to {} here).
    try {
      const parsed: unknown = await c.req.json<Record<string, any>>().catch(() => null);
      if (parsed === null) {
        return fail(c, 'INVALID_INPUT', 'Invalid JSON body.', 400);
      }
      const body = (typeof parsed === 'object' ? parsed : {}) as PrashnaInput;
      if (
        !hasFiniteOptionalNumericFields(body, [
          'year', 'month', 'day', 'hour', 'minute', 'latitude', 'longitude', 'timezoneOffset',
        ])
      ) {
        return fail(c, 'INVALID_INPUT', 'Invalid numeric parameters: numeric fields must be numbers.', 400);
      }
      const rangeError = findNumericRangeViolation(body);
      if (rangeError) {
        return fail(c, 'INVALID_INPUT', rangeError, 400);
      }
      const result = calculatePrashnaService(body);
      logCalculation(c, '/api/v1/astrology/prashna', body);
      logHistory('/api/v1/astrology/prashna', body, result, c);
      return ok(c, result);
    } catch {
      return fail(c, 'PRASHNA_CALCULATION_FAILED', 'Prashna calculation failed.', 500);
    }
  }
}
