/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: the paid deep-report PDF must be gated by a purchase, but the
 * gate must only bite once the product is configured.
 *
 * - No active `astro_deep_report` product  -> DENIED (fail-closed) for normal
 *   users, even a Razorpay/Zoho payer; only a DB-verified super admin passes.
 * - Product configured, user did not buy   -> denied (402-shaped reason).
 * - Product configured, user bought by Razorpay or Zoho -> allowed.
 * - Super admin                            -> always allowed.
 *
 * Run: npx tsx backend/tests/test-deep-report-access.ts
 */

import assert from 'node:assert/strict';

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { requireDeepReportAccess } = await import(
    '../services/core-api/src/modules/payments/entitlement.service.ts'
  );

  const origQuery = db.query.bind(db);
  let configured = false;
  let purchased = false;
  let zohoPurchased = false;

  (db as any).query = async (sql: string, params: unknown[]) => {
    if (sql.includes('FROM payment_products')) {
      return { rows: configured ? [{ '?column?': 1 }] : [] };
    }
    if (sql.includes('FROM razorpay_orders')) {
      // Mock ignores SQL semantics, so pin the per-user filter on BOTH branches:
      // dropping `user_id = $1` would let one payer's order unlock every account.
      assert.equal((sql.match(/user_id = \$1/g) ?? []).length, 2, 'both gateways filter by user_id');
      assert.deepEqual(params, ['user_a', 'astro_deep_report']);
      const includesZoho = sql.includes('FROM zoho_payment_sessions');
      return { rows: purchased || (includesZoho && zohoPurchased) ? [{ id: 'order_test' }] : [] };
    }
    return { rows: [] };
  };

  try {
    configured = false;
    purchased = false;
    let access = await requireDeepReportAccess('user_a', false);
    assert.equal(access.allowed, false, 'unconfigured gate denies a normal user');
    assert.equal(access.code, 'NOT_CONFIGURED');
    purchased = true;
    zohoPurchased = true;
    assert.equal((await requireDeepReportAccess('user_a', false)).allowed, false, 'payer denied while product is not configured');
    assert.equal((await requireDeepReportAccess('admin_user', true)).allowed, true, 'super admin allowed while unconfigured');
    assert.doesNotMatch(access.reason ?? '', /astro_deep_report|payment_products|sql/i, 'no internals leaked');
    zohoPurchased = false;
    console.log('[PASS] unconfigured gate fails closed');

    configured = true;
    purchased = false;
    access = await requireDeepReportAccess('user_a', false);
    assert.equal(access.allowed, false, 'configured gate denies a non-purchaser');
    assert.match(access.reason ?? '', /not been purchased/i);

    purchased = true;
    access = await requireDeepReportAccess('user_a', false);
    assert.equal(access.allowed, true, 'a purchaser is allowed');
    console.log('[PASS] configured gate denies until purchased, then allows');

    purchased = false;
    zohoPurchased = true;
    access = await requireDeepReportAccess('user_a', false);
    assert.equal(access.allowed, true, 'verified Zoho report purchase is allowed');
    console.log('[PASS] Zoho report purchase grants access');

    zohoPurchased = false;
    access = await requireDeepReportAccess('admin_user', true);
    assert.equal(access.allowed, true, 'super admin bypasses the purchase check');
    console.log('[PASS] super admin bypasses the deep-report gate');
  } finally {
    (db as any).query = origQuery;
  }
}


// Exercise the actual entitlement SQL against isolated temporary PostgreSQL
// tables in CI, without provider calls, production data or migration changes.
async function postgresRegression() {
  if (process.env.TEST_DEEP_REPORT_POSTGRES !== 'true') return;
  assert.equal(process.env.PGHOST, '127.0.0.1');
  assert.equal(process.env.PGDATABASE, 'nasven_db');
  assert.equal(process.env.PGUSER, 'nasven_user');
  assert.ok(process.env.PGPASSWORD);
  const { default: pg } = await import('pg');
  const client = new pg.Client({
    host: '127.0.0.1', port: Number(process.env.PGPORT || 5432),
    database: 'nasven_db', user: 'nasven_user', password: process.env.PGPASSWORD,
    connectionTimeoutMillis: 3000,
  });
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { requireDeepReportAccess } = await import('../services/core-api/src/modules/payments/entitlement.service.ts');
  const original = db.query;
  await client.connect();
  try {
    await client.query('CREATE TEMP TABLE payment_products (product_code text, status text)');
    await client.query('CREATE TEMP TABLE razorpay_orders (id uuid, user_id uuid, product_ref text, status text, refunded_at timestamptz)');
    await client.query('CREATE TEMP TABLE zoho_payment_sessions (id uuid, user_id uuid, product_ref text, product_kind text, status text, refunded_at timestamptz)');
    await client.query("INSERT INTO payment_products VALUES ('astro_deep_report','ACTIVE')");
    db.query = (async (sql: string, params: unknown[] = []) => {
      const result = await client.query(sql, params);
      return { rows: result.rows, rowCount: result.rowCount ?? 0, command: result.command };
    }) as typeof db.query;
    const user = '11111111-1111-4111-8111-111111111111';
    const other = '22222222-2222-4222-8222-222222222222';
    const product = 'astro_deep_report';
    const id = '33333333-3333-4333-8333-333333333333';
    async function check(allowed: boolean) {
      assert.equal((await requireDeepReportAccess(user, false)).allowed, allowed);
    }
    await check(false);
    for (const status of ['CREATED', 'PENDING', 'FAILED', 'EXPIRED', 'REFUNDED']) {
      await client.query('INSERT INTO zoho_payment_sessions VALUES ($1,$2,$3,$4,$5)', [id, user, product, 'astrology_report', status]);
      await check(false);
      await client.query('DELETE FROM zoho_payment_sessions');
    }
    for (const [owner, code, kind] of [
      [other, product, 'astrology_report'],
      [user, 'another_product', 'astrology_report'],
      [user, product, 'astrology_plan'],
    ]) {
      await client.query("INSERT INTO zoho_payment_sessions VALUES ($1,$2,$3,$4,'PAID')", [id, owner, code, kind]);
      await check(false);
      await client.query('DELETE FROM zoho_payment_sessions');
    }
    // Another user's PAID Razorpay order (and PAID Zoho session) must not unlock this user.
    await client.query("INSERT INTO razorpay_orders VALUES ($1,$2,$3,'PAID')", [id, other, product]);
    await check(false);
    await client.query("INSERT INTO zoho_payment_sessions VALUES ($1,$2,$3,'astrology_report','PAID')", [id, other, product]);
    await check(false);
    await client.query('DELETE FROM razorpay_orders');
    await client.query('DELETE FROM zoho_payment_sessions');
    await client.query("INSERT INTO zoho_payment_sessions VALUES ($1,$2,$3,'astrology_report','PAID')", [id, user, product]);
    await check(true);
    await client.query('DELETE FROM zoho_payment_sessions');
    await client.query("INSERT INTO razorpay_orders VALUES ($1,$2,$3,'PAID')", [id, user, product]);
    await check(true);
    // A refunded payment (refunded_at set, migration 0115) never unlocks the report.
    await client.query('DELETE FROM razorpay_orders');
    await client.query("INSERT INTO razorpay_orders VALUES ($1,$2,$3,'PAID', now())", [id, user, product]);
    await check(false);
    await client.query('DELETE FROM razorpay_orders');
    await client.query("INSERT INTO zoho_payment_sessions VALUES ($1,$2,$3,'astrology_report','PAID', now())", [id, user, product]);
    await check(false);
    console.log('[PASS] PostgreSQL dual-gateway report entitlement and cross-account (Razorpay and Zoho)/status isolation');
  } finally {
    db.query = original;
    await client.end();
  }
}

main().then(postgresRegression).catch((err) => {
  console.error(err);
  process.exit(1);
});
