/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central PostgreSQL Connection Pool with Zero-Vendor-Lock-In
 * Connects directly to PostgreSQL (Supabase Port 6543/5432 or Linux VPS Port 5432)
 * Pure standard TCP/SSL PostgreSQL protocol (pg-pool). Zero proprietary SDKs.
 */

import { Pool, QueryResult, QueryResultRow } from 'pg';
import { env } from '../config/env';

class DatabaseManager {
  private static instance: DatabaseManager;
  private pool: Pool | null = null;
  private isConnected = false;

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
      const isSslRequired =
        env.DATABASE_SSL ||
        env.DATABASE_URL.includes('supabase.co') ||
        env.DATABASE_URL.includes('pooler.supabase');

      // Strip query params like sslmode=require so rejectUnauthorized takes precedence
      let cleanUrl = env.DATABASE_URL;
      if (cleanUrl.includes('?')) {
        cleanUrl = cleanUrl.split('?')[0];
      }

      this.pool = new Pool({
        connectionString: cleanUrl,
        ssl: isSslRequired ? { rejectUnauthorized: false } : false,
        max: env.DATABASE_POOL_MAX,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
      });

      this.pool.on('error', (err) => {
        console.error('[NASVEN-DB] PostgreSQL client error:', err.message);
      });
    } catch (err: unknown) {
      console.warn('[NASVEN-DB] PostgreSQL Pool initialization notice:', err);
    }
  }

  /**
   * Executes a parameterized SQL query with query timing.
   */
  public async query<T extends QueryResultRow = any>(
    text: string,
    params: any[] = []
  ): Promise<QueryResult<T>> {
    if (!this.pool) {
      throw new Error('PostgreSQL database pool not initialized');
    }
    const start = Date.now();
    try {
      const res = await this.pool.query<T>(text, params);
      const duration = Date.now() - start;
      if (env.NODE_ENV === 'development' && duration > 200) {
        console.warn(`[NASVEN-DB] Slow query (${duration}ms):`, text.slice(0, 100));
      }
      return res;
    } catch (error) {
      console.error('[NASVEN-DB] Query failed:', { text: text.slice(0, 120), error });
      throw error;
    }
  }

  /**
   * Health ping via SELECT 1 against PostgreSQL server.
   */
  public async checkHealth(): Promise<{
    status: string;
    latencyMs: number;
    ssl: boolean;
  }> {
    const start = Date.now();
    try {
      if (!this.pool) {
        return {
          status: 'uninitialized',
          latencyMs: 0,
          ssl: env.DATABASE_SSL,
        };
      }
      await this.pool.query('SELECT 1 AS ping');
      this.isConnected = true;
      return {
        status: 'healthy',
        latencyMs: Date.now() - start,
        ssl: env.DATABASE_SSL,
      };
    } catch {
      this.isConnected = false;
      return {
        status: 'standby',
        latencyMs: Date.now() - start,
        ssl: env.DATABASE_SSL,
      };
    }
  }

  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }
}

export const db = DatabaseManager.getInstance();
