/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central database facade — one API, two runtimes (Rule 18 §2)
 *
 * This file used to own a `pg` Pool. It no longer imports `pg` at all: the
 * driver now lives in core/adapters/db/, and the runtime is chosen there from
 * `RUNTIME`. Everything in the application still calls `db.query(...)` exactly
 * as before, so 570 call sites did not change.
 *
 * SECURITY / RELIABILITY POLICY (unchanged):
 *  - Production NEVER falls back to a hardcoded DB password.
 *  - Production health reports 'unhealthy' when PostgreSQL is unreachable
 *    (no fake 'healthy' from the in-memory mock in production).
 *  - Mock store is a dev/test convenience only.
 */

import { env } from '../config/env';
import { getDbAdapter, isConnectionError } from '../adapters/db';
import type { DbHealth, DbPoolStats, DbQueryResult } from '../adapters/db';
import { MockDatabaseStore } from './mock-store';

class DatabaseManager {
  private static instance: DatabaseManager;
  private isMockActive = false;
  private readonly isProduction = env.NODE_ENV === 'production';

  private constructor() {
    // Test mode without a real database: serve everything from the mock.
    if (env.NODE_ENV === 'test' && !env.USE_REAL_DB) {
      this.isMockActive = true;
    }
  }

  public static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  private mockQuery<T>(text: string, params: unknown[]): DbQueryResult<T> {
    const mockRes = MockDatabaseStore.getInstance().execute(text, params);
    return {
      rows: mockRes.rows as T[],
      rowCount: mockRes.rowCount,
      command: mockRes.command,
    };
  }

  /** True when the mock is serving queries instead of PostgreSQL. */
  public get isMock(): boolean {
    return this.isMockActive;
  }

  /**
   * Executes a parameterized SQL query through the runtime's db adapter.
   * Signature is unchanged from the VPS-only version.
   */
  public async query<T = any>(
    text: string,
    params: unknown[] = []
  ): Promise<DbQueryResult<T>> {
    if (this.isMockActive) {
      if (this.isProduction && !env.ALLOW_MOCK_FALLBACK) {
        throw new Error('[NASVEN-DB] Database is not reachable in production mode.');
      }
      return this.mockQuery<T>(text, params);
    }

    const started = Date.now();
    try {
      const result = await getDbAdapter().query<T>(text, params);
      const duration = Date.now() - started;
      if (env.NODE_ENV === 'development' && duration > 200) {
        console.warn(`[NASVEN-DB] Slow query (${duration}ms):`, text.slice(0, 100));
      }
      return result;
    } catch (err) {
      const allowMock = process.env.ALLOW_MOCK_FALLBACK !== 'false' && (!this.isProduction || env.ALLOW_MOCK_FALLBACK);
      if (isConnectionError(err) && allowMock) {
        this.isMockActive = true;
        return this.mockQuery<T>(text, params);
      }
      throw err;
    }
  }

  /** Health ping through the adapter. Production never fakes a healthy reply. */
  public async checkHealth(): Promise<DbHealth> {
    // Always probe the real database, even while the mock is serving: otherwise
    // one transient error would pin the process to the mock for its whole life.
    const health = await getDbAdapter().checkHealth();

    if (health.status === 'healthy') {
      if (this.isMockActive) {
        console.warn('[NASVEN-DB] database recovered — leaving the mock store.');
        this.isMockActive = false;
      }
      return health;
    }

    const allowMock = process.env.ALLOW_MOCK_FALLBACK !== 'false' && (!this.isProduction || env.ALLOW_MOCK_FALLBACK);
    if (allowMock) {
      this.isMockActive = true;
      return { ...health, status: 'degraded', mode: `${health.mode ?? 'down'} (mock serving)` };
    }
    return { ...health, status: 'unhealthy' };
  }

  /**
   * Runs a callback inside a real transaction on a SINGLE connection
   * (BEGIN -> work -> COMMIT, ROLLBACK on error). The adapter owns the
   * connection; callers must not issue their own BEGIN/COMMIT.
   */
  public async transaction<T>(
    fn: (q: (text: string, params?: unknown[]) => Promise<DbQueryResult>) => Promise<T>
  ): Promise<T> {
    if (this.isMockActive) {
      throw new Error('[NASVEN-DB] Cannot start a transaction while the mock store is active.');
    }
    return getDbAdapter().transaction(fn);
  }

  public async close(): Promise<void> {
    await getDbAdapter().close();
  }

  /** Connection telemetry for the /metrics endpoint. Never throws. */
  public getPoolStats(): DbPoolStats {
    if (this.isMockActive) {
      return { total: 0, idle: 0, waiting: 0, mode: 'in-memory-mock' };
    }
    try {
      return getDbAdapter().stats();
    } catch {
      return { total: 0, idle: 0, waiting: 0, mode: 'unavailable' };
    }
  }
}

export const db = DatabaseManager.getInstance();
