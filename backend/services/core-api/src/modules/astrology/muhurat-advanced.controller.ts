/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Advanced Muhurta & Choghadiya Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { runCalculation } from './controller-utils';
import {
  calculateAdvancedMuhurtaService,
  MuhurtaAdvancedInput,
} from './muhurat-advanced.service';

const OPTIONAL_NUMERIC_FIELDS = ['timezoneOffset', 'latitude', 'longitude'] as const;

export class MuhurtaAdvancedController {
  public static async advanced(c: Context) {
    return runCalculation<MuhurtaAdvancedInput, ReturnType<typeof calculateAdvancedMuhurtaService>>(c, {
      endpoint: '/api/v1/astrology/muhurat/advanced',
      errorCode: 'MUHURTA_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      missingMessage: 'Missing required parameters (year, month, day).',
      optionalNumericFields: OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculateAdvancedMuhurtaService(body),
    });
  }

  public static async choghadiya(c: Context) {
    return runCalculation<MuhurtaAdvancedInput, any>(c, {
      endpoint: '/api/v1/astrology/muhurat/choghadiya',
      errorCode: 'CHOGHADIYA_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      missingMessage: 'Missing required parameters (year, month, day).',
      optionalNumericFields: OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => {
        const full = calculateAdvancedMuhurtaService(body);
        return {
          date: full.date,
          sunrise: full.sunrise,
          sunset: full.sunset,
          dayChoghadiya: full.dayChoghadiya,
          nightChoghadiya: full.nightChoghadiya,
        };
      },
    });
  }

  public static async timings(c: Context) {
    return runCalculation<MuhurtaAdvancedInput, any>(c, {
      endpoint: '/api/v1/astrology/muhurat/timings',
      errorCode: 'TIMINGS_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      missingMessage: 'Missing required parameters (year, month, day).',
      optionalNumericFields: OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => {
        const full = calculateAdvancedMuhurtaService(body);
        return {
          date: full.date,
          sunrise: full.sunrise,
          sunset: full.sunset,
          timings: full.timings,
        };
      },
    });
  }
}
