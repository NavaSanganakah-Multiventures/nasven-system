/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public source-only Graha Laghava (Khemraj 1925) routes.
 *
 * Mounted at /api/v1/public/astrology/grahalaghava
 * Strictly isolated from Drik calculations: accepts explicit source inputs
 * (Shaka, ahargana, chakra, ishtaPala) with zero silent Gregorian/Drik fallback.
 *
 * Rule 12 (< 250 lines) & Rule 18 (runtime-pure; fs/import in core/adapters/).
 */

import { Hono } from 'hono';
import type { Context, MiddlewareHandler } from 'hono';
import {
  DEFAULT_GRAHALAGHAVA_DIR,
  getGrahaLaghavaStatus,
  invokeGrahaLaghava,
  type GrahaLaghavaFn,
} from '../../core/adapters/grahalaghava.adapter';
import { logCalculationHistory, resolveIpAddress } from './usage.service';

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeInputError(err: unknown): string {
  if (!(err instanceof Error)) return 'Invalid source input.';
  const raw = err.message.trim();
  if (!raw || raw.length > 200 || raw.includes('\n') || raw.includes('/') || raw.includes('\\')) {
    return 'Invalid source input.';
  }
  return raw;
}

function unavailableJson(c: Context) {
  return c.json(
    {
      success: false,
      error: {
        code: 'GRAHALAGHAVA_UNAVAILABLE',
        message: 'Pure Graha Laghava engine has not been synced on this server yet.',
      },
    },
    503
  );
}

function createCalculationHandler(path: string, fn: GrahaLaghavaFn, engineDir: string) {
  return async (c: Context) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json(
        { success: false, error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } },
        400
      );
    }
    if (!isPlainObject(body)) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'Request body must be a JSON object.' } },
        400
      );
    }
    try {
      const outcome = await invokeGrahaLaghava(fn, body, engineDir);
      if (!outcome.ok) return unavailableJson(c);
      // Increment astrology_calculation_history so astrologyPublicMiddleware enforces 50/day/IP.
      logCalculationHistory(
        `/api/v1/public/astrology/grahalaghava${path}`,
        body,
        outcome.data,
        resolveIpAddress(c)
      );
      return c.json({
        success: true,
        tradition: 'grahalaghava',
        source_mode: 'khemraj-1925-source-only',
        data: outcome.data,
      });
    } catch (err) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: sanitizeInputError(err) } },
        400
      );
    }
  };
}

export function createGrahaLaghavaRouter(
  rateLimitMiddleware?: MiddlewareHandler,
  engineDir: string = DEFAULT_GRAHALAGHAVA_DIR
): Hono {
  const router = new Hono();

  router.get('/status', async (c) => {
    const status = await getGrahaLaghavaStatus(engineDir);
    return c.json({ success: status.available, data: status }, status.available ? 200 : 503);
  });

  const postPaths: Array<[string, GrahaLaghavaFn]> = [
    ['/ayanamsha', 'calculateAyanamshaKhemraj'],
    ['/source-day', 'sourceDayKhemraj'],
    ['/ishta-day', 'ishtaDayKhemraj'],
    ['/source-count-day', 'sourceCountDayKhemraj'],
  ];

  for (const [path, fn] of postPaths) {
    if (rateLimitMiddleware) {
      router.post(path, rateLimitMiddleware, createCalculationHandler(path, fn, engineDir));
    } else {
      router.post(path, createCalculationHandler(path, fn, engineDir));
    }
  }

  return router;
}
