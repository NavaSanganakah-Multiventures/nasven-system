/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: Razorpay failures must explain themselves, and a subscription
 * whose stored plan id is invalid on the target account must self-heal.
 *
 * 1. RazorpayError carries the gateway's own `error.description` in its
 *    message (a bare "failed with status 400" is undiagnosable).
 * 2. createSubscription: 400-with-plan-reason -> re-push the plan from the
 *    database row to the account, update razorpay_plans, retry once.
 * 3. A 400 that is NOT about the plan (validation) and a 401 (auth) must
 *    propagate untouched — no plan is re-pushed for them.
 *
 * Run: npx tsx backend/tests/test-razorpay-subscription-heal.ts
 */

import assert from 'node:assert/strict';

const PLAN_ROW = {
  plan_code: 'astrology_pro_monthly',
  razorpay_plan_id: 'plan_stale_platform_id',
  name: 'pro',
  description: 'Jyotish Pro (Monthly)',
  amount_paise: '99900',
  currency: 'INR',
  status: 'ACTIVE',
  period: 'monthly',
  interval_count: '1',
};

async function main() {
  const prevKeyId = process.env.ASTROLOGY_RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.ASTROLOGY_RAZORPAY_KEY_SECRET;
  process.env.ASTROLOGY_RAZORPAY_KEY_ID = 'rzp_test_astrology';
  process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = 'test_secret';

  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const rzpModule = await import('../services/core-api/src/modules/payments/razorpay.client.ts');
  const { RazorpayError, razorpay } = rzpModule as any;
  const { createSubscription } = await import(
    '../services/core-api/src/modules/payments/subscription.service.ts'
  );

  let passed = 0;
  const origQuery = (db as any).query.bind(db);
  const origCreateSubscription = (razorpay as any).createSubscription;
  const origCreatePlan = (razorpay as any).createPlan;

  try {
    // --- 1. Error description surfacing ------------------------------------
    const described = new RazorpayError(400, {
      error: { code: 'BAD_REQUEST_ERROR', description: 'The plan id sent is invalid' },
    });
    assert.equal(described.description, 'The plan id sent is invalid');
    assert.ok(
      described.message.includes('The plan id sent is invalid'),
      `message must carry the gateway reason, got: ${described.message}`
    );
    const bare = new RazorpayError(401, { error: { description: 'Authentication failed' } });
    assert.ok(bare.message.includes('Authentication failed'));
    const html = new RazorpayError(502, '<html>gateway down</html>');
    assert.equal(html.description, null, 'non-JSON bodies carry no description');
    assert.ok(html.message.includes('status 502'));
    console.log('[PASS] RazorpayError surfaces the gateway description');
    passed++;

    // --- Shared mocks -------------------------------------------------------
    const planUpdates: unknown[][] = [];
    (db as any).query = async (sql: string, params: unknown[] = []) => {
      if (sql.includes('FROM razorpay_plans') && sql.includes('plan_code = $1')) {
        return { rows: [{ ...PLAN_ROW }] };
      }
      if (sql.includes('UPDATE razorpay_plans') && sql.includes('razorpay_plan_id = $2')) {
        planUpdates.push(params);
        return { rows: [] };
      }
      if (sql.includes('INSERT INTO razorpay_subscriptions')) {
        return { rows: [] };
      }
      return { rows: [] };
    };

    // --- 2. Self-heal: stale plan id -> re-push -> retry succeeds -----------
    let createSubscriptionCalls = 0;
    const pushedPlans: Array<Record<string, unknown>> = [];
    (razorpay as any).createSubscription = async (input: any) => {
      createSubscriptionCalls += 1;
      if (createSubscriptionCalls === 1) {
        assert.equal(input.planId, 'plan_stale_platform_id');
        // Exact wording observed in production (2026-12-21) for a plan id that
        // belongs to another Razorpay account.
        throw new RazorpayError(400, {
          error: { code: 'BAD_REQUEST_ERROR', description: 'The ID provided is invalid or could not be found.' },
        });
      }
      assert.equal(input.planId, 'plan_repushed_001', 'retry must use the re-pushed plan id');
      return { id: 'sub_healed001', status: 'created', short_url: 'https://rzp.io/sub/healed' };
    };
    (razorpay as any).createPlan = async (input: any) => {
      pushedPlans.push(JSON.parse(JSON.stringify(input)));
      return { id: 'plan_repushed_001', status: 'created' };
    };

    const healed = await createSubscription({
      userId: 'user-1',
      orgId: 'org-1',
      planCode: PLAN_ROW.plan_code,
      totalCount: 12,
      account: 'astrology',
    });

    assert.equal(healed.razorpaySubscriptionId, 'sub_healed001');
    assert.equal(createSubscriptionCalls, 2, 'exactly one retry after the heal');
    assert.equal(pushedPlans.length, 1, 'the plan must be re-pushed exactly once');
    assert.equal(pushedPlans[0].amountPaise, 99900, 're-push uses the database price');
    assert.equal(pushedPlans[0].period, 'monthly');
    assert.equal(pushedPlans[0].interval, 1);
    assert.equal((pushedPlans[0].notes as any).plan_code, PLAN_ROW.plan_code);
    assert.equal(planUpdates.length, 1, 'razorpay_plans must store the new id');
    assert.equal(planUpdates[0][1], 'plan_repushed_001');
    assert.equal(healed.keyId, 'rzp_test_astrology');
    console.log('[PASS] stale plan id is re-pushed to the account and the retry succeeds');
    passed++;

    // --- 3a. Non-plan 400 (validation) must NOT trigger a heal --------------
    createSubscriptionCalls = 0;
    pushedPlans.length = 0;
    (razorpay as any).createSubscription = async () => {
      createSubscriptionCalls += 1;
      throw new RazorpayError(400, {
        error: { code: 'BAD_REQUEST_ERROR', description: 'total_count must be greater than 0' },
      });
    };
    let thrown: unknown = null;
    try {
      await createSubscription({
        planCode: PLAN_ROW.plan_code,
        totalCount: 12,
        account: 'astrology',
      });
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof RazorpayError);
    assert.ok((thrown as Error).message.includes('total_count must be greater than 0'));
    assert.equal(pushedPlans.length, 0, 'validation errors must not re-push plans');
    assert.equal(createSubscriptionCalls, 1, 'no retry for a non-plan failure');
    console.log('[PASS] non-plan 400 propagates without a heal attempt');
    passed++;

    // --- 3b. Auth failure (401) must NOT trigger a heal ---------------------
    thrown = null;
    (razorpay as any).createSubscription = async () => {
      throw new RazorpayError(401, {
        error: { code: 'BAD_REQUEST_ERROR', description: 'Authentication failed' },
      });
    };
    try {
      await createSubscription({
        planCode: PLAN_ROW.plan_code,
        totalCount: 12,
        account: 'astrology',
      });
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof RazorpayError);
    assert.ok((thrown as Error).message.includes('Authentication failed'));
    assert.equal(pushedPlans.length, 0, 'auth failures must not re-push plans');
    console.log('[PASS] 401 propagates without a heal attempt');
    passed++;

    // --- 4. Unconfigured account still fails fast with 503-style error ------
    delete process.env.ASTROLOGY_RAZORPAY_KEY_ID;
    thrown = null;
    try {
      await createSubscription({
        planCode: PLAN_ROW.plan_code,
        totalCount: 12,
        account: 'astrology',
      });
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof Error);
    assert.equal((thrown as Error).message, 'Razorpay is not configured');
    assert.equal(pushedPlans.length, 0);
    console.log('[PASS] unconfigured keys still fail fast before any gateway call');
    passed++;

    console.log(`\n${passed} passed, 0 failed`);
  } finally {
    (db as any).query = origQuery;
    (razorpay as any).createSubscription = origCreateSubscription;
    (razorpay as any).createPlan = origCreatePlan;
    // Restore, never delete: a real local run may have real keys in env.
    if (prevKeyId === undefined) delete process.env.ASTROLOGY_RAZORPAY_KEY_ID;
    else process.env.ASTROLOGY_RAZORPAY_KEY_ID = prevKeyId;
    if (prevKeySecret === undefined) delete process.env.ASTROLOGY_RAZORPAY_KEY_SECRET;
    else process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = prevKeySecret;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
