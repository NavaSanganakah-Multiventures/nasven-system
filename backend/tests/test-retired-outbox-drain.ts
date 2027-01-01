import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { drainRetiredEvents, DRAIN_RETIRED_EVENTS_SQL } from '../services/core-api/src/core/events/event.drain';

export async function checkRetiredDrainContract() {
  let calls = 0;
  const q = async (sql: string, params: unknown[]) => {
    calls++;
    assert.equal(sql, DRAIN_RETIRED_EVENTS_SQL);
    assert.deepEqual(params, [20]);
    return { rows: [{ id: 'fixture-a' }, { id: 'fixture-b' }] };
  };
  assert.deepEqual(await drainRetiredEvents(q), ['fixture-a', 'fixture-b']);
  for (const limit of [0, 101, 1.5, NaN]) {
    await assert.rejects(() => drainRetiredEvents(q, limit), /Invalid.*limit/);
  }
  assert.equal(calls, 1);
  await assert.rejects(() => drainRetiredEvents(async () => { throw new Error('fixture outage'); }), /fixture outage/);
  console.log('[PASS] retired outbox drain contract (synthetic)');
}

// Isolated two-connection PostgreSQL recovery fixture; never use remote DB.
export async function checkRetiredDrainPostgres() {
  if (process.env.CI !== 'true' && process.env.USE_REAL_DB !== 'true') {
    console.log('[SKIP] retired outbox PostgreSQL recovery: disposable CI fixture required');
    return;
  }
  assert.equal(process.env.CI, 'true', 'Real outbox test requires disposable CI');
  assert.equal(process.env.USE_REAL_DB, 'true', 'CI must execute real outbox recovery');
  assert.equal(process.env.PGHOST, '127.0.0.1');
  assert.equal(process.env.PGDATABASE, 'nasven_db');
  assert.equal(process.env.PGUSER, 'nasven_user');
  assert.ok(process.env.PGPASSWORD);
  const { default: pg } = await import('pg');
  const config = {
    host: '127.0.0.1', port: Number(process.env.PGPORT || 5432),
    database: 'nasven_db', user: 'nasven_user', password: process.env.PGPASSWORD,
    connectionTimeoutMillis: 3000, statement_timeout: 5000,
  };
  const a = new pg.Client(config);
  const b = new pg.Client(config);
  const schema = 'outbox_ci_' + randomUUID().replaceAll('-', '');
  let created = false;
  try {
    await a.connect();
    await b.connect();
    await a.query('CREATE SCHEMA ' + schema);
    created = true;
    for (const c of [a, b]) await c.query('SET search_path TO ' + schema + ', pg_catalog');
    await a.query(`CREATE TABLE event_outbox (
      id text PRIMARY KEY, status varchar(16) NOT NULL, attempts integer NOT NULL DEFAULT 0,
      next_retry_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      processed_at timestamptz, last_error text
    )`);
    await a.query(`INSERT INTO event_outbox (id, status, next_retry_at, last_error) VALUES
      ('a', 'PENDING', CURRENT_TIMESTAMP - interval '1 second', 'old error'),
      ('b', 'PENDING', CURRENT_TIMESTAMP - interval '1 second', NULL),
      ('c', 'PENDING', CURRENT_TIMESTAMP - interval '1 second', NULL),
      ('future', 'PENDING', CURRENT_TIMESTAMP + interval '1 hour', NULL),
      ('historical', 'RUNNING', CURRENT_TIMESTAMP, NULL),
      ('dead', 'DEAD', CURRENT_TIMESTAMP, NULL)`);
    const drain = (client: typeof a, limit: number) =>
      drainRetiredEvents(async (sql, params) => ({ rows: (await client.query(sql, params)).rows }), limit);
    // a claims and completes one row within a transaction that never commits.
    // b must skip the held row and atomically complete only the other two.
    await a.query('BEGIN');
    assert.deepEqual(await drain(a, 1), ['a']);
    assert.deepEqual((await drain(b, 2)).sort(), ['b', 'c']);
    assert.deepEqual(await drain(b, 20), []);
    await a.query('ROLLBACK');
    assert.deepEqual(await drain(b, 20), ['a'], 'rollback leaves row pending and recoverable');
    assert.deepEqual(await drain(a, 20), [], 'committed rows cannot drain twice');
    const rows = (await a.query('SELECT id, status, attempts, processed_at IS NOT NULL AS processed, last_error FROM event_outbox ORDER BY id')).rows;
    for (const id of ['a', 'b', 'c']) {
      assert.deepEqual(rows.find(r => r.id === id), { id, status: 'DONE', attempts: 1, processed: true, last_error: null });
    }
    for (const [id, status] of [['future', 'PENDING'], ['historical', 'RUNNING'], ['dead', 'DEAD']]) {
      assert.deepEqual(rows.find(r => r.id === id), { id, status, attempts: 0, processed: false, last_error: null });
    }
    console.log('[PASS] PostgreSQL retired outbox: bounded concurrent drain, rollback recovery, no repeat, unaffected historical rows');
  } finally {
    try {
      // Roll back only our fixture transaction, then remove only its own schema.
      if (created) {
        await a.query('ROLLBACK');
        await a.query('DROP SCHEMA ' + schema + ' CASCADE');
      }
    } finally {
      await Promise.allSettled([a.end(), b.end()]);
    }
  }
}
