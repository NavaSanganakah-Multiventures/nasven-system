import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { reserveSharedRateLimit, RESERVE_RATE_LIMIT_SQL } from '../services/core-api/src/core/security/api-rate-limit-reservation';

const firstKey = 'a'.repeat(64);
const secondKey = 'b'.repeat(64);

// Local synthetic check of bounds, parameters and fail-closed semantics.
export async function checkReservationContract() {
  let reads = 0;
  const q = async (sql: string, params: unknown[]) => {
    reads++;
    assert.equal(sql, RESERVE_RATE_LIMIT_SQL);
    assert.deepEqual(params, [firstKey, 8]);
    return { rows: [{ granted: 3, valid_for_ms: 30000 }] };
  };
  assert.deepEqual(await reserveSharedRateLimit(q, firstKey), { granted: 3, validForMs: 30000 });
  for (const size of [0, 9, 1.5, NaN]) await assert.rejects(() => reserveSharedRateLimit(q, firstKey, size));
  await assert.rejects(() => reserveSharedRateLimit(q, 'unverified-header'));
  assert.equal(reads, 1);
  assert.deepEqual(await reserveSharedRateLimit(async () => ({ rows: [] }), firstKey), { granted: 0, validForMs: 0 });
  assert.deepEqual(await reserveSharedRateLimit(async () => ({ rows: [{ granted: 8, valid_for_ms: 0 }] }), firstKey), { granted: 0, validForMs: 0 });
  await assert.rejects(() => reserveSharedRateLimit(async () => ({ rows: [{ granted: 9, valid_for_ms: 1 }] }), firstKey));
  await assert.rejects(() => reserveSharedRateLimit(async () => ({ rows: [{ granted: 1, valid_for_ms: 60001 }] }), firstKey));
  await assert.rejects(() => reserveSharedRateLimit(async () => { throw new Error('db unavailable'); }, firstKey));
  console.log('[PASS] shared admission reservation contract (synthetic)');
}

// Called by the existing real PostgreSQL auth-cap CI step. No live schema or
// payment/user records: two connections share a uniquely named fixture schema.
export async function checkReservationPostgres() {
  if (process.env.USE_REAL_DB !== 'true' && process.env.CI !== 'true') {
    console.log('[SKIP] PostgreSQL shared admission: disposable CI fixture required');
    return;
  }
  assert.equal(process.env.CI, 'true', 'Real reservation test requires disposable CI');
  assert.equal(process.env.USE_REAL_DB, 'true', 'CI must execute the real reservation test');
  assert.equal(process.env.PGHOST, '127.0.0.1');
  assert.equal(process.env.PGDATABASE, 'nasven_db');
  assert.equal(process.env.PGUSER, 'nasven_user');
  assert.ok(process.env.PGPASSWORD);
  const { default: pg } = await import('pg');
  const config = {
    host: '127.0.0.1', port: Number(process.env.PGPORT || 5432),
    database: 'nasven_db', user: 'nasven_user', password: process.env.PGPASSWORD,
    connectionTimeoutMillis: 3000,
  };
  const a = new pg.Client(config);
  const b = new pg.Client(config);
  const schema = 'rate_ci_' + randomUUID().replaceAll('-', '');
  let schemaCreated = false;
  try {
    await a.connect();
    await b.connect();
    await a.query('CREATE SCHEMA ' + schema);
    schemaCreated = true;
    for (const c of [a, b]) await c.query('SET search_path TO ' + schema + ', pg_catalog');
    await a.query(`CREATE TABLE api_rate_limit_windows (
      client_key text PRIMARY KEY, used integer NOT NULL CHECK (used BETWEEN 1 AND 240),
      last_grant integer NOT NULL CHECK (last_grant BETWEEN 1 AND 8), expires_at timestamptz NOT NULL
    )`);
    const reserve = (client: typeof a, key: string, units: number) =>
      reserveSharedRateLimit(async (sql, params) => {
        const result = await client.query(sql, params);
        return { rows: result.rows };
      }, key, units);
    // Requests interleave across two independent connections/replicas.
    const grants = await Promise.all(Array.from({ length: 41 }, (_, index) =>
      reserve(index % 2 === 0 ? a : b, firstKey, 7)
    ));
    assert.equal(grants.reduce((sum, x) => sum + x.granted, 0), 240);
    assert.equal(grants.filter(x => x.granted === 2).length, 1, 'final partial grant');
    assert.equal((await reserve(b, firstKey, 8)).granted, 0);
    assert.equal((await reserve(a, secondKey, 8)).granted, 8);
    // Reserve 8 on a, then abandon it without admitting any requests.
    // b can receive only the remaining 232 units, even if a disappears.
    const afterAbandonment = await Promise.all(Array.from({ length: 34 }, () => reserve(b, secondKey, 7)));
    assert.equal(afterAbandonment.reduce((sum, x) => sum + x.granted, 0), 232, 'abandoned grant stays charged');
    assert.equal(afterAbandonment.filter(x => x.granted === 1).length, 1);
    assert.equal((await reserve(b, secondKey, 8)).granted, 0);
    await a.query("UPDATE api_rate_limit_windows SET expires_at = statement_timestamp() - interval '1 second' WHERE client_key = $1", [firstKey]);
    assert.equal((await reserve(b, firstKey, 8)).granted, 8, 'expired window resets');
    assert.equal((await a.query('SELECT used FROM api_rate_limit_windows WHERE client_key = $1', [secondKey])).rows[0].used, 240);
    console.log('[PASS] PostgreSQL shared admission: two connections, exact cap, partial grant, abandoned grant, isolation and renewal');
  } finally {
    try {
      if (schemaCreated) await a.query('DROP SCHEMA ' + schema + ' CASCADE');
    } finally {
      await Promise.allSettled([a.end(), b.end()]);
    }
  }
}
