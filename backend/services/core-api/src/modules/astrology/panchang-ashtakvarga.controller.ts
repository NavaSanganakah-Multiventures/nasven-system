/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Panchang / Ashtakvarga / Shadbala / Bhavachalit Controllers
 */

import { Context } from 'hono';
import { calculatePanchang, PanchangInput } from './panchang.service';
import { calculateAshtakvarga, AshtakvargaInput } from './ashtakvarga.service';
import { calculateShadbala, ShadbalaInput } from './shadbala.service';
import { calculateBhavachalit, BhavachalitInput } from './bhavachalit.service';
import { runCalculation, STANDARD_OPTIONAL_NUMERIC_FIELDS } from './controller-utils';

const OPTIONAL_CHART_CONTEXT_FIELDS = ['ayanamsa', 'observerType', 'calculationMode'] as const;

export class PanchangController {
  public static async calculate(c: Context) {
    return runCalculation<PanchangInput, ReturnType<typeof calculatePanchang>>(c, {
      endpoint: '/api/v1/astrology/panchang',
      errorCode: 'PANCHANG_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculatePanchang(body),
    });
  }
}

export class AshtakvargaController {
  public static async calculate(c: Context) {
    return runCalculation<AshtakvargaInput, ReturnType<typeof calculateAshtakvarga>>(c, {
      endpoint: '/api/v1/astrology/ashtakvarga',
      errorCode: 'ASHTAKVARGA_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      missingMessage: 'Missing date parameters',
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      optionalStringFields: OPTIONAL_CHART_CONTEXT_FIELDS,
      compute: (body) => calculateAshtakvarga(body),
    });
  }
}

export class ShadbalaController {
  public static async calculate(c: Context) {
    return runCalculation<ShadbalaInput, ReturnType<typeof calculateShadbala>>(c, {
      endpoint: '/api/v1/astrology/shadbala',
      errorCode: 'SHADBALA_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      missingMessage: 'Missing date parameters',
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute: (body) => calculateShadbala(body),
    });
  }
}

export class BhavachalitController {
  public static async calculate(c: Context) {
    return runCalculation<BhavachalitInput, ReturnType<typeof calculateBhavachalit>>(c, {
      endpoint: '/api/v1/astrology/bhavachalit',
      errorCode: 'BHAVACHALIT_CALCULATION_FAILED',
      requiredFields: ['year', 'month', 'day'],
      missingMessage: 'Missing date parameters',
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      optionalStringFields: OPTIONAL_CHART_CONTEXT_FIELDS,
      compute: (body) => calculateBhavachalit(body),
    });
  }
}
