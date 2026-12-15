/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public Astrology Controller — cached, read-only daily sky data.
 *
 * Contract:
 *   - GET only, no authentication, no API key, no monthly quota.
 *   - No database reads or writes. Calculation is pure astronomy-engine.
 *   - Responses carry CDN cache headers and a strong ETag so Cloudflare can
 *     absorb website and crawler traffic without touching core-api.
 *
 * Rule 12 compliant: sub-250 lines.
 */

import { Context } from 'hono';
import crypto from 'node:crypto';
import { calculatePanchang } from '../astrology/panchang.service';
import { calculateAdvancedMuhurtaService } from '../astrology/muhurat-advanced.service';

const DEFAULT_LATITUDE = 28.61;
const DEFAULT_LONGITUDE = 77.21;
const DEFAULT_TIMEZONE_OFFSET = 5.5;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const TODAY_CACHE_SECONDS = 1800;
const ARCHIVE_CACHE_SECONDS = 86400;

interface ResolvedQuery {
  year: number;
  month: number;
  day: number;
  isoDate: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
  isoDate: string;
}

type QueryResult = ResolvedQuery | { error: string };

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Today's civil date in IST — the same clock every Indian panchang uses. */
function istToday(): DateParts {
  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [year, month, day] = isoDate.split('-').map(Number);
  return { year, month, day, isoDate };
}

function parseIsoDate(raw: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day, isoDate: raw };
}

function parseCoordinate(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number | null {
  if (raw === undefined || raw === '') return round2(fallback);
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) return null;
  return round2(value);
}

function parseTimezone(raw: string | undefined): number | null {
  if (raw === undefined || raw === '') return DEFAULT_TIMEZONE_OFFSET;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < -12 || value > 14) return null;
  return round2(value);
}

function resolveQuery(query: Record<string, string>): QueryResult {
  const date = query.date ? parseIsoDate(query.date) : istToday();
  if (!date) {
    return { error: `date must be YYYY-MM-DD between ${MIN_YEAR}-01-01 and ${MAX_YEAR}-12-31.` };
  }

  const latitude = parseCoordinate(query.lat, DEFAULT_LATITUDE, -90, 90);
  if (latitude === null) return { error: 'lat must be a number between -90 and 90.' };

  const longitude = parseCoordinate(query.lon, DEFAULT_LONGITUDE, -180, 180);
  if (longitude === null) return { error: 'lon must be a number between -180 and 180.' };

  const timezoneOffset = parseTimezone(query.tz);
  if (timezoneOffset === null) return { error: 'tz must be a number between -12 and 14.' };

  return { ...date, latitude, longitude, timezoneOffset };
}

function fail(c: Context, status: 400 | 500, code: string, message: string) {
  return c.json({ success: false, error: { code, message } }, status);
}

/**
 * Sends a JSON payload with CDN/ETag semantics.
 * Archive dates are immutable for a day; today's data refreshes every 30 min.
 */
function cachedJson(c: Context, data: unknown, isoDate: string) {
  const body = JSON.stringify({ success: true, data });
  const etag = `"${crypto.createHash('sha256').update(body).digest('base64url')}"`;
  const maxAge =
    isoDate === istToday().isoDate ? TODAY_CACHE_SECONDS : ARCHIVE_CACHE_SECONDS;

  c.header('Cache-Control', `public, s-maxage=${maxAge}, stale-while-revalidate=86400`);
  c.header('ETag', etag);
  c.header('Vary', 'Accept-Encoding');
  c.header('X-Content-Type-Options', 'nosniff');

  if (c.req.header('if-none-match') === etag) {
    return c.body(null, 304);
  }
  return c.body(body, 200, { 'Content-Type': 'application/json; charset=utf-8' });
}

export class PublicAstrologyController {
  /** GET /api/v1/public/astrology/panchang?date=&lat=&lon=&tz= */
  public static panchang(c: Context) {
    const resolved = resolveQuery(c.req.query() as Record<string, string>);
    if ('error' in resolved) {
      return fail(c, 400, 'INVALID_QUERY', resolved.error);
    }

    try {
      const panchang = calculatePanchang({
        year: resolved.year,
        month: resolved.month,
        day: resolved.day,
        hour: 6,
        minute: 0,
        timezoneOffset: resolved.timezoneOffset,
        latitude: resolved.latitude,
        longitude: resolved.longitude,
      });

      return cachedJson(
        c,
        {
          ...panchang,
          date: resolved.isoDate,
          location: {
            latitude: resolved.latitude,
            longitude: resolved.longitude,
            timezoneOffset: resolved.timezoneOffset,
          },
        },
        resolved.isoDate
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Panchang calculation failed.';
      return fail(c, 500, 'PANCHANG_CALCULATION_FAILED', message);
    }
  }

  /** GET /api/v1/public/astrology/muhurat/today?date=&lat=&lon=&tz= */
  public static muhuratToday(c: Context) {
    const resolved = resolveQuery(c.req.query() as Record<string, string>);
    if ('error' in resolved) {
      return fail(c, 400, 'INVALID_QUERY', resolved.error);
    }

    try {
      const muhurat = calculateAdvancedMuhurtaService({
        year: resolved.year,
        month: resolved.month,
        day: resolved.day,
        timezoneOffset: resolved.timezoneOffset,
        latitude: resolved.latitude,
        longitude: resolved.longitude,
      });

      return cachedJson(
        c,
        {
          ...muhurat,
          date: resolved.isoDate,
          location: {
            latitude: resolved.latitude,
            longitude: resolved.longitude,
            timezoneOffset: resolved.timezoneOffset,
          },
        },
        resolved.isoDate
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Muhurat calculation failed.';
      return fail(c, 500, 'MUHURAT_CALCULATION_FAILED', message);
    }
  }
}
