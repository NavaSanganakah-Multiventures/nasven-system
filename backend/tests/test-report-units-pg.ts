/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b concurrency: consumeReportUnit() against a real PostgreSQL (row locks,
 * blocking FOR UPDATE, CHECK used <= total). 30 parallel claims over two pools
 * on ONE payment with 2 units hand out exactly 2 (the waiting requests queue on the
 * row lock, none gets a false refusal) and the rows agree with the claims. Works only in a throwaway schema created and dropped here.
 *   - DATABASE_URL unset locally: prints SKIP and exits 0.
 *   - DATABASE_URL unset with CI=true: FAILS, so CI can never pass silently.
 *
 * Run: DATABASE_URL=... NODE_ENV=test npx tsx backend/tests/test-report-units-pg.ts
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

(process.env as Record<string, string | undefined>).NODE_ENV ??= 'test';
const url = process.env.DATABASE_URL;

async function main() {
  if (!url) {
    if (process.env.CI) {
      console.error('[FAIL] test-report-units-pg: DATABASE_URL is required in CI (postgres service container missing)');
      process.exit(1);
    }
    console.log('[SKIP] test-report-units-pg: DATABASE_URL is not set. It runs in CI against a postgres service container.');
    return;
  }
  const { Pool } = (await import('pg')).default ?? (await import('pg'));
  const { consumeReportUnit, returnReportUnit } = await import('../services/core-api/src/modules/payments/entitlement.units.ts');

  const schema = `ru_${randomBytes(6).toString('hex')}`;
  const admin = new Pool({ connectionString: url, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const cols = `id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, product_ref text, status text NOT NULL DEFAULT 'PAID',
    refunded_at timestamptz, entitlement_units_total int NOT NULL DEFAULT 2, entitlement_units_used int NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(), updated_at timestamptz DEFAULT now(),
    CHECK (entitlement_units_used >= 0 AND entitlement_units_used <= entitlement_units_total)`;
  await admin.query(`CREATE TABLE ${schema}.razorpay_orders (${cols})`);
  await admin.query(`CREATE TABLE ${schema}.zoho_payment_sessions (${cols}, product_kind text NOT NULL DEFAULT 'astrology_report')`);
  await admin.query(`CREATE TABLE ${schema}.system_jobs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), status text NOT NULL,
    entitlement_source text, entitlement_order_id uuid, entitlement_returned_at timestamptz)`);
  const pools = [1, 2].map(() => new Pool({ connectionString: url, max: 10, options: `-c search_path=${schema}` }));
  const claim = async (i: number, user: string) => {
    const client = await pools[i % 2].connect();
    try {
      await client.query('BEGIN');
      const out = await consumeReportUnit((s, p) => client.query(s, p) as never, user);
      await client.query('COMMIT');
      return out;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
  
    // 3. A FAILED job gives its unit back exactly once, even with 10 racing returns; COMPLETED never does.
    const u3 = randomUUID();
    const ord = (await admin.query(`INSERT INTO ${schema}.razorpay_orders (user_id, product_ref, entitlement_units_used) VALUES ($1, $2, 2) RETURNING id`, [u3, product])).rows[0].id;
    const job = async (status: string) => (await admin.query(
      `INSERT INTO ${schema}.system_jobs (status, entitlement_source, entitlement_order_id) VALUES ($1, 'razorpay', $2) RETURNING id`, [status, ord])).rows[0].id;
    const [failedJob, doneJob] = [await job('FAILED'), await job('COMPLETED')];
    const back = await Promise.all(Array.from({ length: 10 }, async (_, i) => {
      const client = await pools[i % 2].connect();
      try {
        await client.query('BEGIN');
        const ok = await returnReportUnit((s, p) => client.query(s, p) as never, failedJob);
        await client.query('COMMIT');
        return ok;
      } finally { client.release(); }
    }));
    assert.equal(back.filter(Boolean).length, 1, 'exactly one racing return wins');
    assert.equal(await used('razorpay_orders', u3), 1);
    assert.equal(await returnReportUnit((s, p) => pools[0].query(s, p) as never, doneJob), false, 'COMPLETED never returns');
    assert.equal(await used('razorpay_orders', u3), 1);
    console.log('[PASS] unit returned exactly once under 10 racing returns; COMPLETED returns nothing');
  } finally {
      client.release();
    }
  };
  const used = async (table: string, user: string) =>
    Number((await admin.query(`SELECT COALESCE(SUM(entitlement_units_used), 0) AS n FROM ${schema}.${table} WHERE user_id = $1`, [user])).rows[0].n);
  const product = 'astro_deep_report';

  try {
    // 1. One Razorpay order, 2 units, 30 parallel claims: never more than 2.
    const u1 = randomUUID();
    await admin.query(`INSERT INTO ${schema}.razorpay_orders (user_id, product_ref) VALUES ($1, $2)`, [u1, product]);
    const r1 = await Promise.all(Array.from({ length: 30 }, (_, i) => claim(i, u1)));
    const got = r1.filter(Boolean).length;
    assert.equal(got, 2, `exactly 2 units handed out, got ${got}`);
    assert.equal(await used('razorpay_orders', u1), 2, 'rows agree with claims');
    assert.equal(await claim(0, u1), null);
    console.log('[PASS] 30 parallel claims on one order: exactly 2 units, the rest are refused');

    // 2. Zoho session, refunded order and another user's order.
    const [u2, other] = [randomUUID(), randomUUID()];
    await admin.query(`INSERT INTO ${schema}.zoho_payment_sessions (user_id, product_ref) VALUES ($1, $2)`, [u2, product]);
    await admin.query(`INSERT INTO ${schema}.razorpay_orders (user_id, product_ref, refunded_at) VALUES ($1, $2, now())`, [u2, product]);
    await admin.query(`INSERT INTO ${schema}.razorpay_orders (user_id, product_ref) VALUES ($1, $2)`, [other, product]);
    const a = await claim(0, u2);
    assert.equal(a?.source, 'zoho');
    assert.ok(await claim(1, u2));
    assert.equal(await claim(0, u2), null);
    assert.equal(await used('razorpay_orders', other), 0, "another user's order untouched");
    assert.equal(await used('razorpay_orders', u2), 0, 'refunded order untouched');
    console.log('[PASS] zoho session consumed, refunded and foreign orders ignored');
  } finally {
    await Promise.all(pools.map((p) => p.end()));
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
