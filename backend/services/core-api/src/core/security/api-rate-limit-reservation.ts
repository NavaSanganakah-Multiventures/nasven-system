/**
 * Core request-based rate-limit reservation primitive (PARTIAL, not wired).
 * A bounded batch reduces database calls when replicas reuse reservations.
 * The database clock and one row per pseudonymous client cap the sum of grants.
 */
export const MAX_RATE_WINDOW_REQUESTS = 240;
export const MAX_RESERVATION = 8;
const WINDOW_MS = 60_000;

type RateLimitQuery = (sql: string, params: unknown[]) => Promise<{
  rows: Array<{ granted: number; valid_for_ms: number }>;
}>;

export interface RateReservation {
  granted: number;
  validForMs: number;
}

// Keep the interval and cap fixed here, not caller-controlled. A conflicting
// row at the limit is not updated. Unused reservations are never returned or
// reissued inside the same window (crash-safe, possibly conservative).
export const RESERVE_RATE_LIMIT_SQL = `
INSERT INTO api_rate_limit_windows (client_key, used, last_grant, expires_at)
VALUES ($1, $2, $2, statement_timestamp() + interval '60 seconds')
ON CONFLICT (client_key) DO UPDATE SET
  last_grant = CASE WHEN api_rate_limit_windows.expires_at <= statement_timestamp()
    THEN EXCLUDED.last_grant ELSE LEAST(EXCLUDED.last_grant, 240 - api_rate_limit_windows.used) END,
  used = CASE WHEN api_rate_limit_windows.expires_at <= statement_timestamp()
    THEN EXCLUDED.used ELSE LEAST(240, api_rate_limit_windows.used + EXCLUDED.used) END,
  expires_at = CASE WHEN api_rate_limit_windows.expires_at <= statement_timestamp()
    THEN EXCLUDED.expires_at ELSE api_rate_limit_windows.expires_at END
WHERE api_rate_limit_windows.expires_at <= statement_timestamp()
   OR api_rate_limit_windows.used < 240
RETURNING last_grant AS granted,
  LEAST(60000, GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (expires_at - clock_timestamp())) * 1000)))::integer AS valid_for_ms
`;

export async function reserveSharedRateLimit(
  q: RateLimitQuery,
  clientKey: string,
  requested: number = MAX_RESERVATION
): Promise<RateReservation> {
  // Only an already-pseudonymized, trusted ingress/client identifier.
  // Do not hash or trust raw client-controlled forwarding headers here.
  if (!/^[a-f0-9]{64}$/.test(clientKey)) throw new Error('Invalid rate-limit client key');
  if (!Number.isInteger(requested) || requested < 1 || requested > MAX_RESERVATION) {
    throw new Error('Invalid rate-limit reservation size');
  }
  const result = await q(RESERVE_RATE_LIMIT_SQL, [clientKey, requested]);
  const row = result.rows[0];
  if (!row) return { granted: 0, validForMs: 0 };
  if (!Number.isInteger(row.granted) || row.granted < 1 || row.granted > requested ||
      !Number.isInteger(row.valid_for_ms) || row.valid_for_ms < 0 || row.valid_for_ms > WINDOW_MS) {
    throw new Error('Invalid rate-limit reservation response');
  }
  // If DB time has expired, deny rather than granting stale capacity.
  return row.valid_for_ms > 0
    ? { granted: row.granted, validForMs: row.valid_for_ms }
    : { granted: 0, validForMs: 0 };
}
