import { randomUUID } from 'node:crypto';
import { CoworkError } from './cowork.types';
import type { DbQueryResult } from '../../core/adapters/db';

const busyRefresh = () => new CoworkError(503, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो सत्र का नवीनीकरण चल रहा है — फिर प्रयास करें');

/** Reserve at least half of the local pool for regular DB work. Reject excess refreshes before obtaining a connection. */
export function createZohoRefreshAdmission(poolMax: number) {
  const limit = Number.isSafeInteger(poolMax) && poolMax >= 2 ? Math.floor(poolMax / 2) : 0;
  let active = 0;
  return async function admit<T>(work: () => Promise<T>): Promise<T> {
    if (active >= limit) throw busyRefresh();
    active++;
    try { return await work(); }
    finally { active--; }
  };
}

export type RefreshQuery = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;
export type RefreshTransaction = <T>(work: (q: RefreshQuery) => Promise<T>) => Promise<T>;

/** Claim in a short transaction. No pooled connection spans the HTTP call. */
export async function withZohoRefreshLock<T>(
  transaction: RefreshTransaction, grantId: string,
  work: (q: RefreshQuery) => Promise<T>, waitMs = 18_000
): Promise<T> {
  const deadline = performance.now() + waitMs;
  const params = [grantId, randomUUID()];
  do {
    const claim = await transaction(q => q(
      `INSERT INTO cowork_zoho_refresh_leases AS l (grant_id, owner_id, expires_at)
       VALUES ($1, $2, clock_timestamp() + interval '45 seconds')
       ON CONFLICT (grant_id) DO UPDATE SET owner_id = EXCLUDED.owner_id, expires_at = EXCLUDED.expires_at
       WHERE l.expires_at <= clock_timestamp() RETURNING true AS acquired`, params));
    if (claim.rows[0]?.acquired) {
      try {
        if (waitMs > 0 && performance.now() >= deadline) throw busyRefresh();
        // Fence each read and CAS against lease expiry or takeover.
        const fenced: RefreshQuery = (sql, values) => transaction(async q => {
          const lease = await q(
            `SELECT owner_id FROM cowork_zoho_refresh_leases
             WHERE grant_id = $1 AND owner_id = $2 AND expires_at > clock_timestamp() FOR UPDATE`, params);
          if (!lease.rows.length) throw busyRefresh();
          return q(sql, values);
        });
        return await work(fenced);
      } finally {
        await transaction(q => q(
          'DELETE FROM cowork_zoho_refresh_leases WHERE grant_id = $1 AND owner_id = $2', params))
          .catch(() => console.warn('Zoho refresh lease cleanup deferred to expiry'));
      }
    }
    const remaining = deadline - performance.now();
    if (remaining <= 0) break;
    await new Promise(resolve => setTimeout(resolve, Math.min(250, remaining)));
  } while (performance.now() < deadline);
  throw busyRefresh();
}
