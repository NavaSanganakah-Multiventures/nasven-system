/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Controller Helpers (standard response + logging)
 */

import { Context } from 'hono';
import { AstrologyAuthContext } from './astrology-auth.middleware';
import { logApiUsage, logCalculationHistory, resolveIpAddress } from './usage.service';

export function ok(c: Context, data: unknown, status = 200): Response {
  return c.json({ success: true, data }, status as 200);
}

export function fail(c: Context, code: string, message: string, status: number): Response {
  return c.json({ success: false, error: { code, message } }, status as 400);
}

export function successWithMessage(c: Context, message: string, data: unknown, status = 200): Response {
  return c.json({ success: true, message, data }, status as 200);
}

export function authCtxOf(c: Context): AstrologyAuthContext | null {
  return (c.get('astrologyAuth') as AstrologyAuthContext | undefined) || null;
}

/** Logs usage + calculation history for a successful calculation response. */
export function logCalculation(
  c: Context,
  endpoint: string,
  requestBody: unknown
): void {
  const authCtx = authCtxOf(c);
  const ip = resolveIpAddress(c);
  if (authCtx && authCtx.userId !== '00000000-0000-0000-0000-000000000000') {
    logApiUsage(authCtx, endpoint, JSON.stringify(requestBody), ip);
  }
}

export function logHistory(endpoint: string, requestBody: unknown, responseData: unknown, c: Context): void {
  logCalculationHistory(endpoint, requestBody, responseData, resolveIpAddress(c));
}