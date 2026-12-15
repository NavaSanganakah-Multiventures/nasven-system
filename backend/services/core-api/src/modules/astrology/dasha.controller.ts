/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Dasha Controller (Vimshottari / Ashtottari / Yogini)
 */

import { Context } from 'hono';
import { calculateDasha, DashaInput, DashaSystemKey } from './dasha.service';
import { runCalculation, STANDARD_OPTIONAL_NUMERIC_FIELDS } from './controller-utils';

export class DashaController {
  private static async handle(c: Context, systemKey: DashaSystemKey, endpoint: string) {
    return runCalculation<DashaInput, ReturnType<typeof calculateDasha>>(c, {
      endpoint,
      errorCode: 'DASHA_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculateDasha(body, systemKey),
    });
  }

  public static vimshottari(c: Context) {
    return DashaController.handle(c, 'vimshottari', '/api/v1/astrology/dasha');
  }

  public static ashtottari(c: Context) {
    return DashaController.handle(c, 'ashtottari', '/api/v1/astrology/dasha/ashtottari');
  }

  public static yogini(c: Context) {
    return DashaController.handle(c, 'yogini', '/api/v1/astrology/dasha/yogini');
  }
}
