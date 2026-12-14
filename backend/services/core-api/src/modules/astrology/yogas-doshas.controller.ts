/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Yogas & Doshas Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { runCalculation, STANDARD_OPTIONAL_NUMERIC_FIELDS } from './controller-utils';
import {
  calculateYogasService,
  calculateDoshasService,
  calculateComprehensiveAnalysisService,
  YogasDoshasInput,
} from './yogas-doshas.service';

export class YogasDoshasController {
  private static async handle(
    c: Context,
    endpoint: string,
    errorCode: string,
    compute: (body: YogasDoshasInput) => unknown
  ) {
    return runCalculation<YogasDoshasInput, any>(c, {
      endpoint,
      errorCode,
      requiredFields: ['year', 'month', 'day'],
      optionalNumericFields: STANDARD_OPTIONAL_NUMERIC_FIELDS,
      compute,
    });
  }

  public static yogas(c: Context) {
    return YogasDoshasController.handle(
      c,
      '/api/v1/astrology/yogas',
      'YOGAS_CALCULATION_FAILED',
      (body) => calculateYogasService(body)
    );
  }

  public static doshas(c: Context) {
    return YogasDoshasController.handle(
      c,
      '/api/v1/astrology/doshas',
      'DOSHAS_CALCULATION_FAILED',
      (body) => calculateDoshasService(body)
    );
  }

  public static comprehensive(c: Context) {
    return YogasDoshasController.handle(
      c,
      '/api/v1/astrology/kundli/comprehensive',
      'COMPREHENSIVE_CALCULATION_FAILED',
      (body) => calculateComprehensiveAnalysisService(body)
    );
  }
}
