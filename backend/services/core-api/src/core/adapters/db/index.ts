/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Database adapter contract (Rule 18 §2)
 *
 * The interface is shaped by what the VPS can do — query, transaction, health,
 * stats — and the Workers implementation is made to fit it, never the other way
 * round. Both runtimes speak PostgreSQL, so SQL, `$1` placeholders, JSONB and
 * the migrations stay identical.
 */

import { env } from '../../config/env';
import { NodeDbAdapter } from './db.node';
import { WorkersDbAdapter } from './db.workers';

export interface DbQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
  command: string;
}

export type DbQueryFn = <T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  params?: unknown[]
) => Promise<DbQueryResult<T>>;

export interface DbHealth {
  status: string;
  latencyMs: number;
  mode?: string;
}

export interface DbPoolStats {
  total: number;
  idle: number;
  waiting: number;
  mode: string;
}

export interface DbAdapter {
  query: DbQueryFn;
  transaction<T>(fn: (q: DbQueryFn) => Promise<T>): Promise<T>;
  checkHealth(): Promise<DbHealth>;
  stats(): DbPoolStats;
  close(): Promise<void>;
}

let adapter: DbAdapter | null = null;

/**
 * The single place in the codebase where a runtime is chosen (Rule 18 §5.3).
 * Everything downstream sees only DbAdapter.
 */
export function getDbAdapter(): DbAdapter {
  if (!adapter) {
    adapter = env.RUNTIME === 'workers' ? new WorkersDbAdapter() : new NodeDbAdapter();
  }
  return adapter;
}

/** Test seam — lets a unit test inject a fake adapter. */
export function setDbAdapter(next: DbAdapter | null): void {
  adapter = next;
}
