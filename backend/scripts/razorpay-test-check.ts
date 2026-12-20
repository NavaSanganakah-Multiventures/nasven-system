/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Razorpay connectivity check — runs against the REAL Razorpay API with
 * whatever credentials are in the environment (test or live keys).
 *
 * Credentials are NEVER hardcoded or echoed here; they come from env:
 *   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
 *
 * Usage (PowerShell):
 *   $env:RAZORPAY_KEY_ID='rzp_test_xxx'; $env:RAZORPAY_KEY_SECRET='xxx'; `
 *   $env:RAZORPAY_WEBHOOK_SECRET='xxx'; npx tsx backend/scripts/razorpay-test-check.ts
 *
 * Checks:
 *   1. Credentials present + test/live mode detection
 *   2. Auth works (listPlans against api.razorpay.com)
 *   3. Order creation works (the exact code path consultation checkout uses)
 *   4. Webhook HMAC signature verification accepts a correctly signed payload
 *      and rejects a tampered one (the exact code path the receiver uses)
 */

import { env } from '../services/core-api/src/core/config/env';
import {
  razorpay,
  razorpayConfigured,
  RazorpayError,
} from '../services/core-api/src/modules/payments/razorpay.client';
import { handleRazorpayWebhook } from '../services/core-api/src/modules/payments/razorpay.webhook';
import { hmacSha256Hex } from '../services/core-api/src/modules/payments/payment-crypto';

let passed = 0;
let failed = 0;

function report(ok: boolean, label: string, detail = '') {
  const tag = ok ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${label}${detail ? ` - ${detail}` : ''}`);
  if (ok) passed++;
  else failed++;
}

function mask(value: string): string {
  if (!value) return '(not set)';
  return `${value.slice(0, 9)}…(${value.length} chars)`;
}

async function main() {
  console.log('========================================================');
  console.log(' NASVEN Razorpay Connectivity Check');
  console.log('========================================================');

  // --- 1. Credential presence + mode ---
  if (!razorpayConfigured()) {
    console.error('[FAIL] RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set.');
    process.exit(1);
  }
  const isTestMode = env.RAZORPAY_KEY_ID.startsWith('rzp_test_');
  console.log(`Key ID : ${mask(env.RAZORPAY_KEY_ID)}`);
  // Never print the secret itself (not even a prefix): presence only.
  console.log(`Secret : ${env.RAZORPAY_KEY_SECRET ? '(set)' : '(not set)'}`);
  console.log(`Mode   : ${isTestMode ? 'TEST (rzp_test_)' : 'LIVE (!!) - be careful'}`);
  report(true, 'Credentials present in environment');
  report(isTestMode, 'Key is a TEST-mode key', isTestMode ? '' : 'This script is meant for rzp_test_ keys');

  // --- 2. Auth check: list one page of plans ---
  try {
    const plans = await razorpay.listPlans(1);
    report(true, 'Auth works - plans listed', `${plans.length} plan(s) visible on the account`);
  } catch (err) {
    if (err instanceof RazorpayError) {
      report(false, 'Auth works - plans listed', `Razorpay responded ${err.status}: ${JSON.stringify(err.body).slice(0, 200)}`);
    } else {
      report(false, 'Auth works - plans listed', (err as Error).message);
    }
    console.error('\nRemaining checks aborted (auth failed).');
    process.exit(1);
  }

  // --- 3. Order creation (same path as consultation checkout) ---
  const receipt = `CONS-CHECK-${Date.now().toString(36)}`.slice(0, 40);
  try {
    const order = await razorpay.createOrder({
      amountPaise: 10000,
      receipt,
      notes: { purpose: 'nasven-connectivity-check' },
    });
    report(
      Boolean(order.id && order.status === 'created'),
      'Order creation works',
      `id=${order.id} amount=${order.amount} status=${order.status}`
    );
  } catch (err) {
    if (err instanceof RazorpayError) {
      report(false, 'Order creation works', `status ${err.status}: ${JSON.stringify(err.body).slice(0, 200)}`);
    } else {
      report(false, 'Order creation works', (err as Error).message);
    }
  }

  // --- 4. Webhook signature verification (same receiver code path) ---
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    console.log('[SKIP] Webhook check - RAZORPAY_WEBHOOK_SECRET is not set.');
  } else {
    const rawBody = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: `pay_check_${Date.now()}`, status: 'captured', amount: 10000 } } },
    });
    const goodSig = await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, rawBody);

    const accepted = await handleRazorpayWebhook(rawBody, goodSig, `evt_check_${Date.now()}`);
    report(
      accepted.accepted,
      'Webhook: correctly signed payload accepted',
      accepted.accepted ? `handled=${accepted.handled}` : `rejected: ${accepted.reason}`
    );

    const rejected = await handleRazorpayWebhook(rawBody, `${goodSig.slice(0, -2)}ff`, undefined);
    report(
      !rejected.accepted && rejected.reason === 'invalid signature',
      'Webhook: tampered signature rejected',
      `accepted=${rejected.accepted} reason=${rejected.reason}`
    );
  }

  console.log('--------------------------------------------------------');
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
