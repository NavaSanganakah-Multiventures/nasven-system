/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Database adapter — workers runtime (Rule 18 §2)
 *
 * Same driver (`pg`), same SQL, same `$1` placeholders as the VPS adapter. The
 * only difference is where the connection comes from: the Hyperdrive binding
 * instead of a local socket, and one short-lived Client per call instead of a
 * long-lived Pool — because a Worker isolate may be torn down between requests.
 *
 * Hyperdrive keeps the real, authenticated connection open near the database,
 * so `connect()` here is cheap. Do not point this at Neon's `-pooler` host:
 * Hyperdrive does the pooling.
 */

import { Client } from 'pg';
import { getHyperdriveConnectionString } from '../../runtime/bindings';
import type { DbAdapter, DbHealth, DbPoolStats, DbQueryFn, DbQueryResult } from './index';

export class WorkersDbAdapter implements DbAdapter {
  private client(): Client {
    const connectionString = getHyperdriveConnectionString();
    if (!connectionString) {
      throw new Error(
        '[NASVEN-DB] HYPERDRIVE binding is missing. Check the hyperdrive entry in ' +
          'infrastructure/cloudflare/wrangler.jsonc and that the Worker received env bindings.'
      );
    }
    return new Client({ connectionString });
  }

  public query: DbQueryFn = async <T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    params: unknown[] = []
  ): Promise<DbQueryResult<T>> => {
    const client = this.client();
    await client.connect();
    try {
      const res = await client.query(text, params);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? 0, command: res.command };
    } finally {
      // Hyperdrive owns the real connection; closing the proxy client is cheap.
      await client.end().catch(() => undefined);
    }
  };

  public async transaction<T>(fn: (q: DbQueryFn) => Promise<T>): Promise<T> {
    const client = this.client();
    await client.connect();

    const run: DbQueryFn = async <R extends Record<string, unknown> = Record<string, unknown>>(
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
      await client.end().catch(() => undefined);
    }
  }

  public async checkHealth(): Promise<DbHealth> {
    const started = Date.now();
    try {
      await this.query('SELECT 1 AS ping');
      return { status: 'healthy', latencyMs: Date.now() - started, mode: 'hyperdrive' };
    } catch (err) {
      return {
        status: 'unhealthy',
        latencyMs: Date.now() - started,
        mode: err instanceof Error ? err.message.slice(0, 80) : 'database-unreachable',
      };
    }
  }

  public stats(): DbPoolStats {
    // There is no local pool to report on: Hyperdrive pools upstream.
    return { total: 0, idle: 0, waiting: 0, mode: 'hyperdrive' };
  }

  public async close(): Promise<void> {
    // Nothing is held between calls.
  }
}
