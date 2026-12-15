/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Single source of truth for session lifetimes.
 *
 * Before this file the 2-hour window was copy-pasted into login, 2FA, refresh,
 * the session guard, the session list and the cleanup cron, while
 * `JWT_REFRESH_EXPIRES_IN` sat unused in env.ts. Changing a policy number in
 * one place silently left the others behind, which is how "the session dies
 * after two hours" survived multiple reviews.
 *
 * Every value is exposed as a getter so callers never snapshot a stale number
 * at import time, and the arithmetic lives in exactly one place.
 */

import { env } from '../config/env';

const DAY_MS = 24 * 60 * 60 * 1000;

const UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 60 * 60_000,
  d: DAY_MS,
  w: 7 * DAY_MS,
};

/**
 * Parses a compact duration ("90d", "15m", "12h", "30s") into milliseconds.
 * Returns the fallback for empty/invalid/zero values so a typo can never
 * produce a zero-length session (instant logout for every user).
 */
export function parseDurationMs(value: string | undefined | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d|w)?$/i.exec(String(value).trim());
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = (match[2] || 'ms').toLowerCase();
  const ms = amount * (UNIT_MS[unit] ?? 1);
  return Number.isFinite(ms) && ms > 0 ? ms : fallbackMs;
}

export const sessionPolicy = {
  /** Sliding refresh-token lifetime; every activity pushes it forward. */
  get refreshMs(): number {
    return parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 90 * DAY_MS);
  },
  /** Inactivity window after which the session is revoked. */
  get idleMs(): number {
    return this.idleDays * DAY_MS;
  },
  /** Hard ceiling measured from session creation, regardless of activity. */
  get absoluteMs(): number {
    return this.absoluteDays * DAY_MS;
  },
  get idleDays(): number {
    return Math.max(1, env.SESSION_IDLE_DAYS);
  },
  get absoluteDays(): number {
    return Math.max(1, env.SESSION_ABSOLUTE_DAYS);
  },
  /** Access-token TTL as advertised to clients (JWT signing uses the same env). */
  get accessTtl(): string {
    return env.JWT_ACCESS_EXPIRES_IN;
  },
};
