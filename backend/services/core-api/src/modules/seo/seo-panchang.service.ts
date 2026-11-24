/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * SEO module — public panchang cache service (Rule 19 §1, §3.2, §4)
 *
 * One job: given a date and a location, return the panchang payload from
 * `seo_panchang_cache`, computing it from the real engine only on a miss.
 *
 * Why a cache and not a live call: the calculation endpoints sit behind
 * `astrologyAuthMiddleware`, which meters usage per user/API key. A public page
 * view must never consume that quota, and must not pay ephemeris cost on every
 * request. Compute once, store, read forever (Rule 19 §4.2).
 *
 * Rule 12: this file stays under 250 lines.
 */

import { db } from '../../core/db/pool';
import { calculatePanchang, PanchangResult } from '../astrology/panchang.service';

export interface SeoPanchangKey {
  /** Calendar date, `YYYY-MM-DD`. */
  date: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  citySlug?: string | null;
}

export interface SeoPanchangPayload {
  date: string;
  location: { lat: number; lon: number; tz: number; citySlug: string | null };
  panchang: PanchangResult;
}

export interface SeoPanchangResult {
  payload: SeoPanchangPayload;
  cached: boolean;
  computedAt: string;
}

/** Rule 19 §3.2 — the only dates that may be indexed. */
export const PAST_WINDOW_DAYS = 30;
export const FUTURE_WINDOW_DAYS = 365;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ENGINE_VERSION = 'panchang-v1';

export function isIsoDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed)) return false;
  // Rejects 2027-02-31 and friends, which Date.parse happily rolls over.
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

function utcDayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}

/** True when the date is inside the 30-day past / 365-day future index window. */
export function isWithinIndexWindow(date: string, now: Date = new Date()): boolean {
  const today = utcDayNumber(now.toISOString().slice(0, 10));
  const target = utcDayNumber(date);
  const diff = target - today;
  return diff >= -PAST_WINDOW_DAYS && diff <= FUTURE_WINDOW_DAYS;
}

/** Cache keys are rounded so 23.9194 and 23.9195 share one row. */
function roundKey(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

interface CacheRow {
  payload: SeoPanchangPayload;
  computed_at: string;
}

/**
 * Reads the cached payload, or computes and stores it on a miss.
 * Throws on a database error — Rule 19 §1.2 forbids a silent placeholder.
 */
export async function getOrComputePanchang(key: SeoPanchangKey): Promise<SeoPanchangResult> {
  const latKey = roundKey(key.latitude);
  const lonKey = roundKey(key.longitude);
  const tzKey = roundKey(key.timezoneOffset, 1);
  const citySlug = key.citySlug?.trim() || null;

  const hit = await db.query<CacheRow>(
    `SELECT payload, computed_at
       FROM seo_panchang_cache
      WHERE cache_date = $1 AND lat_key = $2 AND lon_key = $3 AND tz = $4
      LIMIT 1`,
    [key.date, latKey, lonKey, tzKey]
  );

  const row = hit.rows[0];
  if (row) {
    return { payload: row.payload, cached: true, computedAt: row.computed_at };
  }

  const [year, month, day] = key.date.split('-').map(Number);
  const panchang = calculatePanchang({
    year,
    month,
    day,
    hour: 12,
    minute: 0,
    timezoneOffset: key.timezoneOffset,
    latitude: key.latitude,
    longitude: key.longitude,
  });

  const payload: SeoPanchangPayload = {
    date: key.date,
    location: {
      lat: key.latitude,
      lon: key.longitude,
      tz: key.timezoneOffset,
      citySlug,
    },
    panchang,
  };

  await db.query(
    `INSERT INTO seo_panchang_cache
       (cache_date, lat_key, lon_key, tz, city_slug, payload, engine_version)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (cache_date, lat_key, lon_key, tz) DO NOTHING`,
    [key.date, latKey, lonKey, tzKey, citySlug, JSON.stringify(payload), ENGINE_VERSION]
  );

  return { payload, cached: false, computedAt: new Date().toISOString() };
}
