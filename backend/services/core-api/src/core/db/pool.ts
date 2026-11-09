/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central PostgreSQL Connection Pool with Zero-Vendor-Lock-In
 * 100% In-Built Local Engine (Strictly 127.0.0.1 / Local Unix Socket)
 * Zero External Database URLs - Fully Self-Contained VPS Data Layer
 *
 * SECURITY / RELIABILITY POLICY:
 *  - Production NEVER falls back to a hardcoded DB password.
 *  - Production health reports 'unhealthy' when PostgreSQL is unreachable
 *    (no fake 'healthy' from the in-memory mock in production).
 *  - Mock store is a dev/test convenience only.
 */

import { Pool, QueryResult, QueryResultRow } from 'pg';
import { env } from '../config/env';
import { MockDatabaseStore } from './mock-store';

class DatabaseManager {
  private static instance: DatabaseManager;
  private pool: Pool | null = null;
  private isConnected = false;
  private isMockActive = false;
  private isProduction = process.env.NODE_ENV === 'production';

  private constructor() {
    this.initPool();
  }

  public static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  private initPool(): void {
    try {
      if (process.env.NODE_ENV === 'test' && process.env.USE_REAL_DB !== 'true') {
        this.isMockActive = true;
        this.isConnected = true;
        return;
      }

      const dbPassword = process.env.NASVEN_DB_PASSWORD || process.env.PGPASSWORD || '';

      // Fail-fast in production: no credentials => no pool (queries throw loudly)
      if (!dbPassword && this.isProduction) {
        console.error(
          '[NASVEN-DB] FATAL: NASVEN_DB_PASSWORD is not set in production. ' +
            'Run infrastructure/scripts/setup-vps.sh to provision credentials.'
        );
        return;
      }

      this.pool = new Pool({
        host: process.env.PGHOST || '127.0.0.1',
        port: Number(process.env.PGPORT || 5432),
        database: process.env.PGDATABASE || 'nasven_db',
        user: process.env.PGUSER || 'nasven_user',
        password: dbPassword || 'dev-local-password-change-me',
        ssl: false,
        max: Number(process.env.DATABASE_POOL_MAX || 20),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });

      this.pool.on('error', () => {
        if (!this.isProduction || process.env.ALLOW_MOCK_FALLBACK === 'true') {
          this.isMockActive = true;
        }
      });
    } catch {
      if (!this.isProduction || process.env.ALLOW_MOCK_FALLBACK === 'true') {
        this.isMockActive = true;
      }
    }
  }

  /**
   * Executes a parameterized SQL query with query timing and guarded fallback.
   */
  public async query<T extends QueryResultRow = any>(
    text: string,
    params: any[] = []
  ): Promise<QueryResult<T>> {
    if (this.isMockActive || !this.pool) {
      if (this.isProduction && process.env.ALLOW_MOCK_FALLBACK !== 'true') {
        throw new Error('[NASVEN-DB] In-built PostgreSQL is not reachable in production mode.');
      }
      const mockRes = MockDatabaseStore.getInstance().execute(text, params);
      return {
        rows: mockRes.rows as T[],
        rowCount: mockRes.rowCount,
        command: mockRes.command,
        oid: 0,
        fields: [],
      };
    }

    const start = Date.now();
    try {
      const res = await this.pool.query<T>(text, params);
      const duration = Date.now() - start;
      if (env.NODE_ENV === 'development' && duration > 200) {
        console.warn(`[NASVEN-DB] Slow query (${duration}ms):`, text.slice(0, 100));
      }
      return res;
    } catch (err: any) {
      const isConnError = ['ECONNREFUSED', 'ETIMEDOUT', '57P01', '57P02', '57P03'].includes(err.code);
      if (isConnError && (!this.isProduction || process.env.ALLOW_MOCK_FALLBACK === 'true')) {
        this.isMockActive = true;
        const mockRes = MockDatabaseStore.getInstance().execute(text, params);
        return {
          rows: mockRes.rows as T[],
          rowCount: mockRes.rowCount,
          command: mockRes.command,
          oid: 0,
          fields: [],
        };
      }
      throw err;
    }
  }

  /**
   * Health ping via SELECT 1 against in-built PostgreSQL.
   * In production, an unreachable database reports 'unhealthy'.
   */
  public async checkHealth(): Promise<{
    status: string;
    latencyMs: number;
    ssl: boolean;
    mode?: string;
  }> {
    const start = Date.now();
    try {
      if (!this.pool) {
        this.initPool();
      }

      if (this.pool) {
        await this.pool.query('SELECT 1 AS ping');
        this.isConnected = true;
        this.isMockActive = false;
        return {
          status: 'healthy',
          latencyMs: Date.now() - start,
          ssl: false,
          mode: 'in-built-vps-postgresql',
        };
      }

      if (this.isProduction) {
        return { status: 'unhealthy', latencyMs: Date.now() - start, ssl: false, mode: 'database-unreachable' };
      }

      return { status: 'healthy', latencyMs: 1, ssl: false, mode: 'in-memory-mock' };
    } catch {
      if (this.isProduction && process.env.ALLOW_MOCK_FALLBACK !== 'true') {
        return { status: 'unhealthy', latencyMs: Date.now() - start, ssl: false, mode: 'database-unreachable' };
      }
      this.isConnected = true;
      this.isMockActive = true;
      return { status: 'healthy', latencyMs: Date.now() - start, ssl: false, mode: 'in-memory-mock' };
    }
  }

  /**
   * Runs a callback inside a real PostgreSQL transaction on a SINGLE
   * dedicated connection (BEGIN -> work -> COMMIT, ROLLBACK on error).
   * NOTE: Do NOT use db.query('BEGIN')/('COMMIT') directly — the shared pool
   * would run those statements on different connections, silently breaking
   * atomicity.
   */
  public async transaction<T>(
    fn: (q: (text: string, params?: any[]) => Promise<QueryResult>) => Promise<T>
  ): Promise<T> {
    if (!this.pool) {
      throw new Error('[NASVEN-DB] Cannot start transaction: PostgreSQL pool is not available.');
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn((text, params) => client.query(text, params));
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }

  /**
   * Connection-pool telemetry for the /metrics exposition endpoint.
   * Never throws — a missing pool simply reports zeros.
   */
  public getPoolStats(): { total: number; idle: number; waiting: number; mode: string } {
    const mode = this.isMockActive ? 'in-memory-mock' : 'postgresql';
    if (!this.pool) {
      return { total: 0, idle: 0, waiting: 0, mode };
    }
    return {
      total: this.pool.totalCount,
      idle: this.pool.idleCount,
      waiting: this.pool.waitingCount,
      mode,
    };
  }
}

export const db = DatabaseManager.getInstance();