/**
 * Integration Test: Astrology Dual-Gateway Subscriptions (Razorpay + Zoho Payments)
 * Exercises DB catalog seeding (0067), gateway status, auth enforcement, Zoho HMAC
 * webhook + callback verification, and instant plan entitlement upgrade (`free` -> `acharya`).
 */

import assert from 'node:assert/strict';
import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { hmacSha256Hex } from '../services/core-api/src/modules/payments/payment-crypto';
import { handleZohoWebhook } from '../services/core-api/src/modules/payments/zoho.webhook';
import { verifyZohoCallbackSignature } from '../services/core-api/src/modules/payments/zoho.client';

async function run() {
  console.log('\n===== RUNNING ASTROLOGY DUAL-GATEWAY BILLING SUITE =====\n');
  const stamp = Date.now();
  const email = `billing.test.${stamp}@nasven.com`;
  const password = 'AstroBilling@123';

  // 1. Public catalog must include free, pro (monthly/yearly), acharya (monthly/yearly), enterprise
  const plansRes = await app.request('/api/v1/astrology/plans');
  assert.equal(plansRes.status, 200, 'GET /astrology/plans must return 200');
  const plansJson = (await plansRes.json()) as any;
  assert.ok(plansJson.success, 'plans envelope success=true');
  const planCodes = new Set(plansJson.data.plans.map((p: any) => p.plan_code).filter(Boolean));
  assert.ok(planCodes.has('astrology_pro_monthly'), 'Seeded astrology_pro_monthly');
  assert.ok(planCodes.has('astrology_pro_yearly'), 'Seeded astrology_pro_yearly');
  assert.ok(planCodes.has('astrology_acharya_monthly'), 'Seeded astrology_acharya_monthly');
  assert.ok(planCodes.has('astrology_acharya_yearly'), 'Seeded astrology_acharya_yearly');
  assert.ok(typeof plansJson.data.gateways?.razorpay === 'boolean', 'gateways.razorpay boolean present');
  assert.ok(typeof plansJson.data.gateways?.zoho === 'boolean', 'gateways.zoho boolean present');

  // 2. Public gateways endpoint
  const gwRes = await app.request('/api/v1/payments/gateways');
  assert.equal(gwRes.status, 200, 'GET /payments/gateways must return 200');

  // 3. Protected billing endpoints must reject unauthenticated calls with 401
  const unauthStatus = await app.request('/api/v1/astrology/billing/status');
  assert.equal(unauthStatus.status, 401, 'GET /billing/status without Bearer must return 401');
  const unauthZoho = await app.request('/api/v1/astrology/billing/zoho/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ planCode: 'astrology_pro_monthly' }),
  });
  assert.equal(unauthZoho.status, 401, 'POST /billing/zoho/subscribe without Bearer must return 401');

  // 4. Register + verify + login user
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Billing Tester', email, password }),
  });
  const regJson = (await regRes.json()) as any;
  assert.equal(regRes.status, 201, 'User registration succeeded');

  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });

  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginJson = (await loginRes.json()) as any;
  const token = String(loginJson.data?.tokens?.accessToken || '');
  const userId = String(loginJson.data?.user?.id || '');
  assert.ok(token && userId, 'Logged in user token and userId received');

  // Ensure initial profile + API key exists with free plan
  const profBefore = await app.request('/api/v1/astrology/profile', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const profBeforeJson = (await profBefore.json()) as any;
  assert.equal(profBeforeJson.data?.user?.plan, 'free', 'Initial user plan is free');

  // 5. Authenticated /billing/status succeeds
  const statusRes = await app.request('/api/v1/astrology/billing/status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(statusRes.status, 200, 'Authenticated /billing/status must return 200');

  // 6. Unconfigured gateway calls fail gracefully with 503 (never 500)
  const rzpSub = await app.request('/api/v1/astrology/billing/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ planCode: 'astrology_pro_monthly' }),
  });
  assert.equal(rzpSub.status, 503, 'Razorpay subscribe returns 503 when unconfigured');

  const zohoSub = await app.request('/api/v1/astrology/billing/zoho/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ planCode: 'astrology_acharya_yearly' }),
  });
  assert.equal(zohoSub.status, 503, 'Zoho subscribe returns 503 when unconfigured');

  // 7. Zoho callback signature & signed webhook activation (idempotent + upgrades plan -> acharya)
  const dummySigningKey = ['dummy', 'zoho', 'signing', stamp].join('-');
  const dummyWebhookSecret = ['dummy', 'zoho', 'webhook', stamp].join('-');
  process.env.ZOHO_PAYMENTS_SIGNING_KEY = dummySigningKey;
  process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET = dummyWebhookSecret;
  const sessionId = `zps_test_${stamp}`;
  const paymentId = `zp_test_${stamp}`;
  const cbSig = await hmacSha256Hex(dummySigningKey, `${paymentId}|${sessionId}`);
  assert.equal(await verifyZohoCallbackSignature(paymentId, sessionId, cbSig), true, 'Valid Zoho callback signature passes');
  assert.equal(await verifyZohoCallbackSignature(paymentId, sessionId, 'bad_sig'), false, 'Tampered Zoho callback signature rejected');

  await db.query(
    `INSERT INTO zoho_payment_sessions
       (user_id, product_kind, product_ref, plan_code, amount_paise, currency, reference_number, zoho_session_id, status)
     VALUES ($1, 'astrology_plan', 'astrology_acharya_yearly', 'astrology_acharya_yearly', 1999000, 'INR', $2, $3, 'CREATED')`,
    [userId, `ref_${stamp}`, sessionId]
  );

  const rawBody = JSON.stringify({
    event_id: `evt_zoho_${stamp}`,
    event_type: 'payment.succeeded',
    event_data: { payment: { payment_id: paymentId, payments_session_id: sessionId, amount: 19990 } },
  });
  const ts = String(Date.now());
  const whSig = await hmacSha256Hex(dummyWebhookSecret, `${ts}.${rawBody}`);

  const rejected = await handleZohoWebhook(rawBody, `t=${ts},v=0000`, `evt_zoho_${stamp}`);
  assert.equal(rejected.accepted, false, 'Invalid Zoho webhook signature rejected');

  const accepted = await handleZohoWebhook(rawBody, `t=${ts},v=${whSig}`, `evt_zoho_${stamp}`);
  assert.equal(accepted.accepted, true, 'Valid Zoho webhook accepted');
  assert.equal(accepted.duplicate, false, 'First Zoho webhook delivery not marked duplicate');

  const duplicate = await handleZohoWebhook(rawBody, `t=${ts},v=${whSig}`, `evt_zoho_${stamp}`);
  assert.equal(duplicate.duplicate, true, 'Replay Zoho webhook detected as duplicate');

  // Verify user plan upgraded cleanly to acharya (5,000 / 25,000)
  const profAfter = await app.request('/api/v1/astrology/profile', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const profAfterJson = (await profAfter.json()) as any;
  assert.equal(profAfterJson.data?.user?.plan, 'acharya', 'User upgraded to acharya after paid webhook');
  assert.equal(profAfterJson.data?.limits?.dashboard, 5000, 'Acharya dashboard limit applied');
  assert.equal(profAfterJson.data?.limits?.api, 25000, 'Acharya API limit applied');

  const statusAfter = await app.request('/api/v1/astrology/billing/status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const statusAfterJson = (await statusAfter.json()) as any;
  assert.equal(statusAfterJson.data?.subscriptions?.[0]?.gateway, 'ZOHO', 'Billing status records ZOHO subscription');

  console.log('[PASS] All Astrology dual-gateway billing assertions passed!');
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[FAIL] Billing suite failed:', err);
    process.exit(1);
  });
