/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * One transaction helper for the jobs module. The in-memory dev/test store has no
 * real transactions and a single process, so it runs the work inline.
 */
import type { DbQueryResult } from '../../core/adapters/db';
import { db } from '../../core/db/pool';

export type JobsQuery = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

export const jobsTransaction = <T>(work: (q: JobsQuery) => Promise<T>): Promise<T> =>
  db.isMock ? work((sql, params) => db.query(sql, params)) : db.transaction(work);
