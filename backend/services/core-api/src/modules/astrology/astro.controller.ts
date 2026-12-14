/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Astro Controller (planetary positions)
 */

import { Context } from 'hono';
import { calculateAstro, AstroInput } from './astro.service';
import { runCalculation, STANDARD_OPTIONAL_NUMERIC_FIELDS } from './controller-utils';

export class AstroController {
  public static async positions(c: Context) {
    return runCalculation<AstroInput, ReturnType<typeof calculateAstro>>(c, {
      endpoint: '/api/v1/astrology/astro',
      errorCode: 'ASTRO_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculateAstro(body),
    });
  }
}
