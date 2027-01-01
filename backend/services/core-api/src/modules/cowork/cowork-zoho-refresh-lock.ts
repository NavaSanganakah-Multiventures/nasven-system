/** Bounded transaction-scoped lock shared by Cowork replicas, per Zoho grant. */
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

/** Do not wait with a locked DB connection. The provider call has its own 15s deadline. */
export async function withZohoRefreshLock<T>(
  transaction: RefreshTransaction, grantId: string,
  work: (q: RefreshQuery) => Promise<T>, waitMs = 18_000
): Promise<T> {
  // Zero means one nonblocking lock attempt, not zero database-query latency.
  const deadline = performance.now() + waitMs;
  for (let attemptNumber = 0;; attemptNumber++) {
    if (attemptNumber > 0 && performance.now() >= deadline) throw busyRefresh();
    const attempt = await transaction(async q => {
      const result = await q(
        'SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS acquired',
        ['nasven:cowork:zoho-refresh:' + grantId]
      );
      if (result.rows[0]?.acquired !== true) return { acquired: false } as const;
      // Pool acquisition/BEGIN/lock query can consume the remaining wait budget.
      // Never begin provider work after expiry, except the explicit single try.
      if (waitMs > 0 && performance.now() >= deadline) throw busyRefresh();
      // The acquired connection is held only across the bounded refresh and CAS.
      return { acquired: true, value: await work(q) } as const;
    });
    if (attempt.acquired) return attempt.value;
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      throw busyRefresh();
    }
    await new Promise(resolve => setTimeout(resolve, Math.min(100, remaining)));
  }
}
