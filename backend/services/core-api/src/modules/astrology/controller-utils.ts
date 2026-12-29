/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Controller Helpers (standard response + logging)
 */

import { Context } from 'hono';
import { AstrologyAuthContext, GUEST_USER_ID } from './astrology-auth.middleware';
import { logApiUsage, logCalculationHistory, resolveIpAddress } from './usage.service';
import { logger } from '../../core/observability/logger';

export function ok(c: Context, data: unknown, status = 200): Response {
  return c.json({ success: true, data }, status as 200);
}

export function fail(c: Context, code: string, message: string, status: number): Response {
  return c.json({ success: false, error: { code, message } }, status as 400);
}

/** Preserve the public code/status without exposing an engine exception. */
export function unexpectedCalculationFailure(c: Context, _err: unknown, code: string, status: number): Response {
  logger.error('astrology.calculation_failed', {
    code,
    status,
    errorType: 'calculation_failure',
  });
  const message = status === 404
    ? 'No matching result found.'
    : status === 400
      ? 'Calculation failed. Check the input and try again.'
      : 'Calculation unavailable. Please try again.';
  return fail(c, code, message, status);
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
  if (authCtx && authCtx.userId !== GUEST_USER_ID) {
    logApiUsage(authCtx, endpoint, JSON.stringify(requestBody), ip);
  }
}

export function logHistory(endpoint: string, requestBody: unknown, responseData: unknown, c: Context): void {
  logCalculationHistory(endpoint, requestBody, responseData, resolveIpAddress(c));
}

/**
 * Parses a JSON request body, normalizing malformed/empty/non-object bodies
 * to `{}`. Calculation services destructure fields, so `{}` yields the same
 * "missing parameter" validation failures as a primitive body, while a
 * `null` body (previously a TypeError → 500) now reaches the same honest
 * validation path instead of crashing property access.
 */
export async function parseJsonBody<T>(c: Context): Promise<T> {
  const parsed: unknown = await c.req.json<Record<string, any>>().catch(() => null);
  if (parsed === null || typeof parsed !== 'object') return {} as T;
  return parsed as T;
}

/** True when a present value coerces to a finite number (numeric strings included). */
function isFiniteNumeric(value: unknown): boolean {
  return Number.isFinite(Number(value));
}

/**
 * Required-field check preserving the historical `!body[field]` contract:
 * falsy values (undefined, null, 0, '', false) are treated as missing, and
 * present values must also coerce to a finite number. Numeric strings such
 * as "1990" pass, matching the coercion the services already performed.
 */
export function hasRequiredNumericFields(body: unknown, fields: readonly string[]): boolean {
  if (!body || typeof body !== 'object') return false;
  const rec = body as Record<string, unknown>;
  return fields.every((field) => Boolean(rec[field]) && isFiniteNumeric(rec[field]));
}

/** Optional-field check: absent fields pass; present fields must coerce to a finite number. */
export function hasFiniteOptionalNumericFields(body: unknown, fields: readonly string[]): boolean {
  if (!body || typeof body !== 'object') return false;
  const rec = body as Record<string, unknown>;
  return fields.every((field) => rec[field] === undefined || isFiniteNumeric(rec[field]));
}

/** Optional date-string fields shared by several calculation inputs. */
export const STANDARD_OPTIONAL_NUMERIC_FIELDS = [
  'hour',
  'minute',
  'timezoneOffset',
  'latitude',
  'longitude',
] as const;

/**
 * Inclusive ranges for known calculation fields, enforced before the engine
 * runs. Physically-invalid coordinates used to reach the service (latitude
 * 999 → unhandled exception → 500 GOCHAR_CALCULATION_FAILED) and absurd
 * years burned CPU superlinearly (year 99999 ≈ 27s per unauthenticated
 * request vs ~8ms for a normal year — a cheap CPU-DoS vector the 50/day
 * guest limit only bounds per IP). Month/day/hour/minute mirror the birth
 * form's own min/max attributes.
 */
export const NUMERIC_FIELD_RANGES: Record<string, { min: number; max: number }> = {
  year: { min: 1, max: 9999 },
  startYear: { min: 1, max: 9999 },
  month: { min: 1, max: 12 },
  startMonth: { min: 1, max: 12 },
  day: { min: 1, max: 31 },
  startDay: { min: 1, max: 31 },
  hour: { min: 0, max: 23 },
  minute: { min: 0, max: 59 },
  timezoneOffset: { min: -14, max: 14 },
  latitude: { min: -90, max: 90 },
  lat: { min: -90, max: 90 },
  longitude: { min: -180, max: 180 },
  lon: { min: -180, max: 180 },
};

/**
 * First known field outside its inclusive range, or null. Absent fields are
 * skipped (endpoints decide which are required); non-finite values are
 * skipped here because the finite-number checks above own that error.
 */
export function findNumericRangeViolation(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const rec = body as Record<string, unknown>;
  for (const [field, range] of Object.entries(NUMERIC_FIELD_RANGES)) {
    const value = rec[field];
    if (value === undefined || value === null || value === '') continue;
    const n = Number(value);
    if (!Number.isFinite(n)) continue;
    if (n < range.min || n > range.max) {
      return `Invalid range: ${field} must be between ${range.min} and ${range.max}.`;
    }
  }
  return null;
}

export interface CalculationRunOptions<B, R> {
  endpoint: string;
  errorCode: string;
  errorStatus?: number;
  errorStatusFor?: (err: any) => number;
  /** Fields validated with the historical truthy + finite-numeric rule. */
  requiredFields?: readonly string[];
  missingMessage?: string;
  /** When set (e.g. numerology), required fields use the legacy truthy-only rule. */
  requiredTruthyOnly?: boolean;
  optionalNumericFields?: readonly string[];
  invalidNumericMessage?: string;
  /** Optional context selectors: null/absent values keep historical defaults. */
  optionalStringFields?: readonly string[];
  /** Date-valued fields that must parse via `new Date(value)` when present and truthy. */
  optionalDateFields?: readonly string[];
  compute: (body: B) => R;
}

/**
 * Shared shape of every calculation handler: parse body → validate → compute
 * (unchanged service call) → usage/history logging → `{ success, data }`.
 * On failure the endpoint's error code/status pass through; exception text stays private.
 * Bad-input validation failures return 400 INVALID_INPUT before the service
 * is called; inputs the service previously accepted keep flowing through
 * untouched because numeric validation accepts anything coercible to a
 * finite number, exactly like the services' own arithmetic did.
 */
export async function runCalculation<B, R>(c: Context, opts: CalculationRunOptions<B, R>): Promise<Response> {
  try {
    const body = await parseJsonBody<B>(c);
    if (opts.requiredFields) {
      const rec = body as Record<string, unknown> | null;
      const okRequired = opts.requiredTruthyOnly
        ? Boolean(rec) && opts.requiredFields.every((field) => Boolean(rec?.[field]))
        : hasRequiredNumericFields(body, opts.requiredFields);
      if (!okRequired) {
        return fail(
          c,
          'INVALID_INPUT',
          opts.missingMessage ?? 'Missing required date parameters (year, month, day).',
          400
        );
      }
    }
    if (opts.optionalNumericFields && !hasFiniteOptionalNumericFields(body, opts.optionalNumericFields)) {
      return fail(
        c,
        'INVALID_INPUT',
        opts.invalidNumericMessage ?? 'Invalid numeric parameters: numeric fields must be numbers.',
        400
      );
    }
    if (opts.optionalStringFields) {
      const rec = body as Record<string, unknown>;
      const invalid = opts.optionalStringFields.some(field => rec[field] != null && typeof rec[field] !== 'string');
      if (invalid) return fail(c, 'INVALID_INPUT', 'Invalid context parameters: selectors must be strings.', 400);
    }
    const rangeViolation = findNumericRangeViolation(body);
    if (rangeViolation) {
      return fail(c, 'INVALID_INPUT', rangeViolation, 400);
    }
    if (opts.optionalDateFields) {
      const rec = body as Record<string, unknown> | null;
      const badDate = opts.optionalDateFields.some((field) => {
        const value = rec?.[field];
        return Boolean(value) && Number.isNaN(new Date(value as any).getTime());
      });
      if (badDate) {
        return fail(c, 'INVALID_INPUT', 'Invalid date parameters.', 400);
      }
    }
    const result = opts.compute(body);
    logCalculation(c, opts.endpoint, body);
    logHistory(opts.endpoint, body, result, c);
    return ok(c, result);
  } catch (err: unknown) {
    const status = opts.errorStatusFor ? opts.errorStatusFor(err) : (opts.errorStatus ?? 500);
    return unexpectedCalculationFailure(c, err, opts.errorCode, status);
  }
}
