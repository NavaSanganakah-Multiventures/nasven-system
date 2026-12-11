/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payment verification & webhook replay regression tests.
 *
 * Run: npx tsx backend/tests/test-payment-verification-hardening.ts
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { razorpayKeyId } from '../services/core-api/src/modules/payments/razorpay.client';
import { verifyZohoWebhookHeader } from '../services/core-api/src/modules/payments/zoho.client';

async function main() {
  let passed = 0;

  // 1. Razorpay account-scoped keyId
  const prevPlat = process.env.RAZORPAY_KEY_ID;
  const prevAstro = process.env.ASTROLOGY_RAZORPAY_KEY_ID;
  process.env.RAZORPAY_KEY_ID = 'rzp_live_platform_key';
  process.env.ASTROLOGY_RAZORPAY_KEY_ID = 'rzp_live_astrology_key';
  try {
    assert.equal(razorpayKeyId('platform'), 'rzp_live_platform_key');
    assert.equal(razorpayKeyId('astrology'), 'rzp_live_astrology_key');
    console.log('[PASS] razorpayKeyId returns account-scoped key');
    passed++;
  } finally {
    if (prevPlat === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevPlat;
    if (prevAstro === undefined) delete process.env.ASTROLOGY_RAZORPAY_KEY_ID;
    else process.env.ASTROLOGY_RAZORPAY_KEY_ID = prevAstro;
  }

  // 2. Zoho webhook replay tolerance (5-minute window)
  const prevSecret = process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET;
  process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET = 'zoho_test_secret';
  try {
    const body = '{"event_type":"payment.succeeded"}';
    const staleTs = String(Date.now() - 10 * 60 * 1000);
    const staleSig = crypto
      .createHmac('sha256', process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET)
      .update(`${staleTs}.${body}`)
      .digest('hex');
    assert.equal(await verifyZohoWebhookHeader(body, `t=${staleTs},v=${staleSig}`), false);
    console.log('[PASS] verifyZohoWebhookHeader rejects expired webhook timestamps (>5m)');
    passed++;

    const freshTs = String(Date.now());
    const freshSig = crypto
      .createHmac('sha256', process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET)
      .update(`${freshTs}.${body}`)
      .digest('hex');
    assert.equal(await verifyZohoWebhookHeader(body, `t=${freshTs},v=${freshSig}`), true);
    console.log('[PASS] verifyZohoWebhookHeader accepts fresh webhook timestamps');
    passed++;
  } finally {
    if (prevSecret === undefined) delete process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET;
    else process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET = prevSecret;
  }

  console.log(`\n${passed} passed, 0 failed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
