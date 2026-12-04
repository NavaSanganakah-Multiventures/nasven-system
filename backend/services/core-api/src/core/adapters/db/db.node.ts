/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Database adapter — node-vps runtime (Rule 18 §2)
 *
 * The behaviour that shipped on the dedicated VPS: one `pg` Pool against the
 * local PostgreSQL (127.0.0.1), max `DATABASE_POOL_MAX` connections, no SSL,
 * and a guarded in-memory fallback outside production.
 */

import { Pool, type PoolConfig } from 'pg';
import { env } from '../../config/env';
import type { DbAdapter, DbHealth, DbPoolStats, DbQueryFn, DbQueryResult } from './index';

export class NodeDbAdapter implements DbAdapter {
  private pool: Pool | null = null;
  private mockActive = false;

  private initPool(): Pool | null {
    if (this.pool) return this.pool;

    const password = env.DB_PASSWORD;
    const connectionString = env.DATABASE_URL;

    // Fail-fast in production: no credentials => no pool (queries throw loudly).
    if (!connectionString && !password && env.NODE_ENV === 'production') {
      console.error(
        '[NASVEN-DB] FATAL: neither DATABASE_URL nor NASVEN_DB_PASSWORD is set in production. ' +
          'Provision the database credentials before starting the API.'
      );
      return null;
    }

    const localHosts = new Set(['127.0.0.1', 'localhost', '::1', '0.0.0.0', 'host.docker.internal', 'postgres']);
    const rejectUnauthorized =
      process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' &&
      process.env.PGSSLMODE?.toLowerCase() !== 'no-verify';

    let poolConfig: PoolConfig;

    if (connectionString) {
      // Managed Postgres (Neon, RDS, ...) — SSL is on by default unless the URL
      // explicitly disables it. `sslmode=require` still verifies the server
      // certificate; set DB_SSL_REJECT_UNAUTHORIZED=false only for self-signed
      // origins.
      let parsed: URL;
      try {
        parsed = new URL(connectionString);
      } catch {
        throw new Error('[NASVEN-DB] DATABASE_URL is not a valid PostgreSQL URL.');
      }
      const sslMode = (parsed.searchParams.get('sslmode') || process.env.PGSSLMODE || '').toLowerCase();
      const isLocal = localHosts.has(parsed.hostname);
      const useSsl =
        sslMode === 'disable'
          ? false
          : sslMode === 'require' || sslMode === 'verify-ca' || sslMode === 'verify-full'
            ? true
            : !isLocal;

      poolConfig = {
        connectionString,
        ssl: useSsl ? { rejectUnauthorized } : false,
        max: env.DB_POOL_MAX,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      };
    } else {
      const isLocal = localHosts.has(env.DB_HOST);
      const sslMode = process.env.PGSSLMODE?.toLowerCase();
      const useSsl =
        process.env.DB_SSL === 'true' ||
        sslMode === 'require' ||
        sslMode === 'verify-ca' ||
        sslMode === 'verify-full' ||
        (!isLocal && sslMode !== 'disable');

      poolConfig = {
        host: env.DB_HOST,
        port: env.DB_PORT,
        database: env.DB_NAME,
        user: env.DB_USER,
        password: password || 'dev-local-password-change-me',
        ssl: useSsl ? { rejectUnauthorized } : false,
        max: env.DB_POOL_MAX,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      };
    }

    this.pool = new Pool(poolConfig);


    this.pool.on('error', (err) => {
      // Never swallow: a silent pool failure is how production dies quietly.
      console.error('[NASVEN-DB] pool error:', err instanceof Error ? err.message : err);
      if (env.NODE_ENV !== 'production' || env.ALLOW_MOCK_FALLBACK) {
        this.mockActive = true;
      }
    });

    return this.pool;
  }

  public get isMockActive(): boolean {
    return this.mockActive;
  }

  public markMock(): void {
    this.mockActive = true;
  }

  public query: DbQueryFn = async <T = any>(
    text: string,
    params: unknown[] = []
  ): Promise<DbQueryResult<T>> => {
    const pool = this.initPool();
    if (!pool) {
      throw new Error('[NASVEN-DB] In-built PostgreSQL is not reachable in production mode.');
    }
    const res = await pool.query(text, params);
    return {
      rows: res.rows as T[],
      rowCount: res.rowCount ?? 0,
      command: res.command,
    };
  };

  public async transaction<T>(fn: (q: DbQueryFn) => Promise<T>): Promise<T> {
    const pool = this.initPool();
    if (!pool) {
      throw new Error('[NASVEN-DB] Cannot start transaction: PostgreSQL pool is not available.');
    }

    const client = await pool.connect();
    const run: DbQueryFn = async <R = any>(
      text: string,
      params: unknown[] = []
    ): Promise<DbQueryResult<R>> => {
      const res = await client.query(text, params);
      return { rows: res.rows as R[], rowCount: res.rowCount ?? 0, command: res.command };
    };

    try {
      await client.query('BEGIN');
      const result = await fn(run);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  public async checkHealth(): Promise<DbHealth> {
    const started = Date.now();
    try {
      const pool = this.initPool();
      if (!pool) {
        return { status: 'unhealthy', latencyMs: 0, mode: 'database-unreachable' };
      }
      await pool.query('SELECT 1 AS ping');
      this.mockActive = false;
      return { status: 'healthy', latencyMs: Date.now() - started, mode: 'postgresql-pool' };
    } catch (err) {
      // The mock fallback is applied by core/db/pool.ts, not here — so this
      // adapter never reports a healthy mock it does not actually serve.
      const message = err instanceof Error ? err.message.slice(0, 80) : 'database-unreachable';
      return { status: 'unhealthy', latencyMs: Date.now() - started, mode: message };
    }
  }

  public stats(): DbPoolStats {
    const mode = this.mockActive ? 'in-memory-mock' : 'postgresql';
    if (!this.pool) return { total: 0, idle: 0, waiting: 0, mode };
    return {
      total: this.pool.totalCount,
      idle: this.pool.idleCount,
      waiting: this.pool.waitingCount,
      mode,
    };
  }

  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}
