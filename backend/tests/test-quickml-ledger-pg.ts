// Disposable GitHub-hosted PostgreSQL fixture, migrated through 0114.
// Covers the SQL side of the QuickML ledger (migration 0114, quickml.ledger.pg.ts).
// The decision logic itself is covered without a database in test-quickml-adapter.ts.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db } from '../services/core-api/src/core/db/pool';
import { env } from '../services/core-api/src/core/config/env';
import { QuickMlDeniedError, QuickMlLedger } from '../services/core-api/src/modules/ai/quickml/quickml.ledger';
import { PgLedgerStore } from '../services/core-api/src/modules/ai/quickml/quickml.ledger.pg';
import type { QuickMlLimits } from '../services/core-api/src/modules/ai/quickml/quickml.config';

const BIG: QuickMlLimits = {
  monthlyCapMicroInr: 12_500_000_000, dailyTokens: 2_000_000, dailyCalls: 1000, userDailyCalls: 50, orgDailyCalls: 200,
};

async function denial(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (err) {
    return err instanceof QuickMlDeniedError ? err.reason : `other:${(err as Error).message}`;
  }
}

async function run() {
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
  assert.equal(env.NODE_ENV, 'test');
  assert.equal(env.USE_REAL_DB, true);
  assert.equal(env.DB_HOST, '127.0.0.1');
  assert.ok(process.env.CI_PG_PASSWORD);
  assert.ok(env.DB_PASSWORD === process.env.CI_PG_PASSWORD, 'Expected disposable CI credential');

  const key = randomUUID().replaceAll('-', '').slice(0, 12);
  const a = { userId: `u-${key}-a`, orgId: `o-${key}` };
  const b = { userId: `u-${key}-b`, orgId: `o-${key}` };
  const ledger = new QuickMlLedger(new PgLedgerStore());

  // Reserve, then settle with real usage: the worst case is replaced by actual cost.
  const first = await ledger.reserve(a, BIG, 1000, 1024);
  assert.equal(first.reservedMicroInr, 1000 * 17 + 1024 * 34);
  let row = (await db.query('SELECT * FROM quickml_usage_ledger WHERE id = $1', [first.id])).rows[0];
  assert.equal(row.status, 'RESERVED');
  assert.equal(Number(row.cost_micro_inr), first.reservedMicroInr);
  // A second reservation while the first is in flight is refused (durable concurrency 1).
  assert.equal(await denial(() => ledger.reserve(b, BIG, 10, 10)), 'in_flight');
  await ledger.settle(first.id, 100, 50);
  row = (await db.query('SELECT * FROM quickml_usage_ledger WHERE id = $1', [first.id])).rows[0];
  assert.equal(row.status, 'SETTLED');
  assert.equal(Number(row.cost_micro_inr), 100 * 17 + 50 * 34);
  assert.equal(Number(row.total_tokens), 150);
  assert.ok(row.settled_at);

  // Parallel reservations from separate connections: exactly one wins.
  const results = await Promise.allSettled([1, 2, 3, 4].map(() => ledger.reserve(b, BIG, 10, 10)));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, 'advisory lock admits one reservation');
  const winner = results.find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<{ id: string }>;

  // An unknown outcome (timeout) keeps the reserved cost and stops counting as in flight.
  await ledger.markUnknown(winner.value.id);
  row = (await db.query('SELECT * FROM quickml_usage_ledger WHERE id = $1', [winner.value.id])).rows[0];
  assert.equal(row.status, 'UNKNOWN');
  assert.equal(Number(row.cost_micro_inr), 10 * 17 + 10 * 34);
  await ledger.markUnknown(winner.value.id); // idempotent
  await ledger.settle(winner.value.id, 1, 1); // cannot rewrite a finished row
  row = (await db.query('SELECT * FROM quickml_usage_ledger WHERE id = $1', [winner.value.id])).rows[0];
  assert.equal(row.status, 'UNKNOWN');
  assert.equal(Number(row.cost_micro_inr), 10 * 17 + 10 * 34);

  // Boundaries against real totals: read them, then set limits one step either side.
  const totals = (await db.query(
    `SELECT COALESCE(SUM(cost_micro_inr), 0) AS cost, COALESCE(SUM(total_tokens), 0) AS tokens, COUNT(*) AS calls
       FROM quickml_usage_ledger WHERE usage_day >= date_trunc('month', (now() AT TIME ZONE 'UTC')::date)::date`)).rows[0];
  const cost = Number(totals.cost);
  const need = 5 * 17 + 5 * 34;
  const okCap = await ledger.reserve(a, { ...BIG, monthlyCapMicroInr: cost + need }, 5, 5);
  await ledger.settle(okCap.id, 0, 0);

  assert.equal(await denial(() => ledger.reserve(a, { ...BIG, monthlyCapMicroInr: cost + need - 1 }, 5, 5)), 'monthly_cap');
  const today = "usage_day = (now() AT TIME ZONE 'UTC')::date";
  const count = async (where: string, params: unknown[] = []) =>
    Number((await db.query(`SELECT COUNT(*) AS n FROM quickml_usage_ledger WHERE ${today} ${where}`, params)).rows[0].n);
  const userCalls = await count('AND user_id = $1', [a.userId]);
  const orgCalls = await count('AND org_id = $1', [a.orgId]);
  const dayCalls = await count('');
  assert.equal(await denial(() => ledger.reserve(a, { ...BIG, userDailyCalls: userCalls }, 1, 1)), 'user_cap');
  assert.equal(await denial(() => ledger.reserve(a, { ...BIG, orgDailyCalls: orgCalls }, 1, 1)), 'org_cap');
  assert.equal(await denial(() => ledger.reserve(a, { ...BIG, dailyCalls: dayCalls }, 1, 1)), 'daily_calls');
  const oneBelow = await ledger.reserve(a, { ...BIG, userDailyCalls: userCalls + 1, orgDailyCalls: orgCalls + 1, dailyCalls: dayCalls + 1 }, 1, 1);
  await ledger.settle(oneBelow.id, 0, 0);
  const dayTokens = Number((await db.query(
    "SELECT COALESCE(SUM(total_tokens), 0) AS t FROM quickml_usage_ledger WHERE usage_day = (now() AT TIME ZONE 'UTC')::date")).rows[0].t);
  assert.equal(await denial(() => ledger.reserve(a, { ...BIG, dailyTokens: dayTokens + 1 }, 1, 1)), 'daily_tokens');
  const allowed = await ledger.reserve(a, { ...BIG, dailyTokens: dayTokens + 2 }, 1, 1);
  await ledger.settle(allowed.id, 0, 0);

  // Stale reservations (crashed instance) stop blocking but stay counted as spend.
  const stale = await ledger.reserve(a, BIG, 1, 1);
  await db.query("UPDATE quickml_usage_ledger SET created_at = now() - interval '5 minutes' WHERE id = $1", [stale.id]);
  const after = await ledger.reserve(b, BIG, 1, 1);
  await ledger.settle(after.id, 0, 0);
  assert.equal((await db.query('SELECT status FROM quickml_usage_ledger WHERE id = $1', [stale.id])).rows[0].status, 'RESERVED');

  // Table constraints hold the invariants even if the application is wrong.
  await assert.rejects(() => db.query(
    "INSERT INTO quickml_usage_ledger (user_id, org_id, cost_micro_inr, total_tokens) VALUES ('x', 'y', -1, 0)"));
  await assert.rejects(() => db.query(
    "INSERT INTO quickml_usage_ledger (user_id, org_id, status, cost_micro_inr, total_tokens) VALUES ('x', 'y', 'BOGUS', 0, 0)"));

  await db.query('DELETE FROM quickml_usage_ledger WHERE user_id LIKE $1', [`u-${key}-%`]);
  console.log('QuickML ledger PG checks passed');
  await db.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
