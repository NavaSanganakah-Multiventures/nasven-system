/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: the paid deep-report PDF must be gated by a purchase, but the
 * gate must only bite once the product is configured.
 *
 * - No active `astro_deep_report` product  -> allowed (current behaviour,
 *   logged) so an unconfigured deployment is not silently broken.
 * - Product configured, user did not buy   -> denied (402-shaped reason).
 * - Product configured, user bought        -> allowed.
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

  (db as any).query = async (sql: string) => {
    if (sql.includes('FROM payment_products')) {
      return { rows: configured ? [{ '?column?': 1 }] : [] };
    }
    if (sql.includes('FROM razorpay_orders')) {
      return { rows: purchased ? [{ id: 'order_test' }] : [] };
    }
    return { rows: [] };
  };

  try {
    configured = false;
    purchased = false;
    let access = await requireDeepReportAccess('user_a', false);
    assert.equal(access.allowed, true, 'unconfigured gate allows (public behaviour)');
    assert.equal(access.reason, undefined);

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
    access = await requireDeepReportAccess('admin_user', true);
    assert.equal(access.allowed, true, 'super admin bypasses the purchase check');
    console.log('[PASS] super admin bypasses the deep-report gate');
  } finally {
    (db as any).query = origQuery;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
