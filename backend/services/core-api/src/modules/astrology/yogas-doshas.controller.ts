/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Yogas & Doshas Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { ok, fail, logCalculation, logHistory } from './controller-utils';
import {
  calculateYogasService,
  calculateDoshasService,
  calculateComprehensiveAnalysisService,
  YogasDoshasInput,
} from './yogas-doshas.service';

export class YogasDoshasController {
  public static async yogas(c: Context) {
    try {
      const body = (await c.req.json()) as YogasDoshasInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateYogasService(body);
      logCalculation(c, '/api/v1/astrology/yogas', body);
      logHistory('/api/v1/astrology/yogas', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'YOGAS_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async doshas(c: Context) {
    try {
      const body = (await c.req.json()) as YogasDoshasInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateDoshasService(body);
      logCalculation(c, '/api/v1/astrology/doshas', body);
      logHistory('/api/v1/astrology/doshas', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'DOSHAS_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async comprehensive(c: Context) {
    try {
      const body = (await c.req.json()) as YogasDoshasInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateComprehensiveAnalysisService(body);
      logCalculation(c, '/api/v1/astrology/kundli/comprehensive', body);
      logHistory('/api/v1/astrology/kundli/comprehensive', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'COMPREHENSIVE_CALCULATION_FAILED', err.message, 500);
    }
  }
}
