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
// A session TTL beyond ten years is certainly a typo; reject it instead of
// handing `new Date()` an out-of-range value.
const MAX_DURATION_MS = 10 * 365 * DAY_MS;
// Below a minute is almost certainly a typo ("1ms") that would expire every
// session instantly. Fall back to the default and let server.ts warn loudly.
const MIN_REFRESH_MS = 60_000;
const DEFAULT_REFRESH_MS = 90 * DAY_MS;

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
 * The unit is mandatory: a bare number ("90") is ambiguous and a unitless
 * `JWT_REFRESH_EXPIRES_IN=90` would otherwise mean 90 milliseconds and log
 * every user out instantly. Invalid, unitless or zero values use the fallback.
 */
export function parseDurationMs(value: string | undefined | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d|w)$/i.exec(String(value).trim());
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const ms = amount * (UNIT_MS[unit] ?? 1);
  return Number.isFinite(ms) && ms > 0 && ms <= MAX_DURATION_MS ? ms : fallbackMs;
}

export const sessionPolicy = {
  /** Sliding refresh-token lifetime; every activity pushes it forward. */
  get refreshMs(): number {
    const configured = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, DEFAULT_REFRESH_MS);
    // A sub-minute value is a typo that would expire every session instantly.
    // Fall back to the default; server.ts logs a startup warning so this is
    // never a silent override.
    return configured < MIN_REFRESH_MS ? DEFAULT_REFRESH_MS : configured;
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
    // Invariant: the ceiling must cover both the inactivity window and the
    // sliding refresh window, otherwise one policy silently shadows the other
    // (e.g. idle 60d with absolute 30d makes the inactivity branch unreachable).
    return Math.max(1, env.SESSION_ABSOLUTE_DAYS, this.idleDays, Math.ceil(this.refreshMs / DAY_MS));
  },
  /** Access-token TTL as advertised to clients (JWT signing uses the same env). */
  get accessTtl(): string {
    return env.JWT_ACCESS_EXPIRES_IN;
  },
  /** The same access TTL in whole seconds (OAuth `expires_in`). */
  get accessTtlSeconds(): number {
    // No floor above the signed TTL: advertising 60s for a 30s JWT would make
    // OAuth clients hold a token the signature already considers expired.
    return Math.max(1, Math.floor(parseDurationMs(env.JWT_ACCESS_EXPIRES_IN, 15 * 60_000) / 1000));
  },
};
