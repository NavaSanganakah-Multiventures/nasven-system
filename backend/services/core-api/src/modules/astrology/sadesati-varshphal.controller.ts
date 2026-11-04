/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Sade Sati, Varshphal & Prashna Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { ok, fail, logCalculation, logHistory } from './controller-utils';
import { calculateSadeSatiService, SadeSatiInput } from './sadesati.service';
import {
  calculateVarshphalService,
  calculatePrashnaService,
  VarshphalInput,
  PrashnaInput,
} from './varshphal.service';

export class SadesatiVarshphalController {
  public static async sadesati(c: Context) {
    try {
      const body = (await c.req.json()) as SadeSatiInput;
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      const result = calculateSadeSatiService(body);
      logCalculation(c, '/api/v1/astrology/sadesati', body);
      logHistory('/api/v1/astrology/sadesati', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'SADESATI_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async varshphal(c: Context) {
    try {
      const body = (await c.req.json()) as VarshphalInput;
      if (!body.birthYear || !body.birthMonth || !body.birthDay || !body.targetYear) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters (birthYear, birthMonth, birthDay, targetYear).', 400);
      }
      const result = calculateVarshphalService(body);
      logCalculation(c, '/api/v1/astrology/varshphal', body);
      logHistory('/api/v1/astrology/varshphal', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'VARSHPHAL_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async prashna(c: Context) {
    try {
      const body = (await c.req.json()) as PrashnaInput;
      const result = calculatePrashnaService(body);
      logCalculation(c, '/api/v1/astrology/prashna', body);
      logHistory('/api/v1/astrology/prashna', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'PRASHNA_CALCULATION_FAILED', err.message, 500);
    }
  }
}
