/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Jaimini & KP Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { runCalculation, STANDARD_OPTIONAL_NUMERIC_FIELDS } from './controller-utils';
import { calculateJaiminiService, JaiminiInput } from './jaimini.service';
import { calculateKpService, KpInput } from './kp.service';

export class JaiminiKpController {
  public static async jaimini(c: Context) {
    return runCalculation<JaiminiInput, ReturnType<typeof calculateJaiminiService>>(c, {
      endpoint: '/api/v1/astrology/jaimini',
      errorCode: 'JAIMINI_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculateJaiminiService(body),
    });
  }

  public static async kp(c: Context) {
    return runCalculation<KpInput, ReturnType<typeof calculateKpService>>(c, {
      endpoint: '/api/v1/astrology/kp',
      errorCode: 'KP_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculateKpService(body),
    });
  }
}
