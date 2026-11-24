/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * SEO module — public read routes (Rule 19 §1.3, §4.2)
 *
 * Mounted at `/api/v1/astrology/public`. Deliberately outside
 * `astrologyAuthMiddleware`: a public page view is not a metered API call and
 * must never create an API key or write a usage row (Rule 19 §1, Rule 02).
 *
 * Abuse is bounded by a per-IP token bucket and by CDN caching, not by auth.
 *
 * Rule 12: this file stays under 250 lines.
 */

import { Hono } from 'hono';
import { Context } from 'hono';
import {
  getOrComputePanchang,
  isIsoDate,
  isWithinIndexWindow,
} from './seo-panchang.service';

export const seoRouter = new Hono();

/** Fallback location: the registered office at Gindorhaat, Biaora (IST). */
const DEFAULT_LAT = 23.9194;
const DEFAULT_LON = 76.9099;
const DEFAULT_TZ = 5.5;

const RATE_LIMIT_PER_MINUTE = 120;
const RATE_WINDOW_MS = 60_000;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function clientIp(c: Context): string {
  return (
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    'unknown'
  );
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    if (buckets.size > 5_000) {
      // Cheap eviction: drop everything already expired.
      for (const [key, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(key);
      }
    }
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_PER_MINUTE;
}

function numberParam(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

/** Today's date in IST — the one page allowed a short cache window (Rule 19 §4.2). */
function todayInIst(): string {
  return new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

seoRouter.get('/panchang/:date', async (c: Context) => {
  const ip = clientIp(c);
  if (isRateLimited(ip)) {
    return c.json(
      { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests.' } },
      429
    );
  }

  const date = c.req.param('date') ?? '';
  if (!isIsoDate(date)) {
    return c.json(
      { success: false, error: { code: 'INVALID_DATE', message: 'Date must be YYYY-MM-DD.' } },
      400
    );
  }

  if (!isWithinIndexWindow(date)) {
    // Rule 19 §3.2 — outside the window the page must not exist for crawlers.
    return c.json(
      { success: false, error: { code: 'OUT_OF_WINDOW', message: 'Date is outside the index window.' } },
      404
    );
  }

  const latitude = numberParam(c.req.query('lat'), DEFAULT_LAT, -90, 90);
  const longitude = numberParam(c.req.query('lon'), DEFAULT_LON, -180, 180);
  const timezoneOffset = numberParam(c.req.query('tz'), DEFAULT_TZ, -12, 14);
  const citySlug = c.req.query('city') || null;

  try {
    const result = await getOrComputePanchang({
      date,
      latitude,
      longitude,
      timezoneOffset,
      citySlug,
    });

    const isToday = date === todayInIst();
    c.header(
      'Cache-Control',
      isToday ? 'public, max-age=300, s-maxage=300' : 'public, max-age=31536000, immutable'
    );

    return c.json({
      success: true,
      data: result.payload,
      meta: { cached: result.cached, computedAt: result.computedAt },
    });
  } catch {
    // Rule 19 §1.2 / Rule 00 §4.3 — fail loudly, never render a placeholder.
    return c.json(
      { success: false, error: { code: 'PANCHANG_UNAVAILABLE', message: 'Panchang could not be computed.' } },
      503
    );
  }
});
