/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payment amount / currency guard tests.
 *
 * The checkout signature proves that a payment id belongs to an order. It
 * does NOT prove that the customer paid the full amount — before this guard
 * a partially paid (or zero-value) payment could mark the whole order as
 * PAID and unlock the product.
 *
 * The comparison is a pure function so it can be pinned without a gateway.
 *
 * Run: npx tsx backend/tests/test-payments-amount-guard.ts
 */

import assert from 'node:assert/strict';
import { paymentCoversOrder } from '../services/core-api/src/modules/payments/payment-amount';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, (err as Error).message);
    failed++;
  }
}

test('a payment that covers the order is accepted', () => {
  const outcome = paymentCoversOrder({ paidAmount: 99900, paidCurrency: 'INR' }, 99900, 'INR');
  assert.equal(outcome.ok, true);
});

test('a larger payment is accepted (tips / rounding)', () => {
  const outcome = paymentCoversOrder({ paidAmount: 100000, paidCurrency: 'INR' }, 99900, 'INR');
  assert.equal(outcome.ok, true);
});

test('a partially paid payment is rejected', () => {
  const outcome = paymentCoversOrder({ paidAmount: 100, paidCurrency: 'INR' }, 99900, 'INR');
  assert.equal(outcome.ok, false);
  assert.match(outcome.reason ?? '', /less than the order amount/);
});

test('a zero-value payment is rejected', () => {
  const outcome = paymentCoversOrder({ paidAmount: 0, paidCurrency: 'INR' }, 99900, 'INR');
  assert.equal(outcome.ok, false);
  assert.match(outcome.reason ?? '', /less than the order amount/);
});

test('an unknown amount is rejected (fail closed — callers only check captured payments)', () => {
  const outcome = paymentCoversOrder({ paidAmount: null, paidCurrency: null }, 99900, 'INR');
  assert.equal(outcome.ok, false, 'missing payment amount must not cover the order');
  assert.match(outcome.reason ?? '', /not reported/i);
});

test('a mismatched currency is rejected', () => {
  const outcome = paymentCoversOrder({ paidAmount: 99900, paidCurrency: 'USD' }, 99900, 'INR');
  assert.equal(outcome.ok, false);
  assert.match(outcome.reason ?? '', /currency/);
});

test('a non-finite amount is rejected (NaN is a number but compares false)', () => {
  const nanOutcome = paymentCoversOrder({ paidAmount: Number.NaN, paidCurrency: 'INR' }, 99900, 'INR');
  assert.equal(nanOutcome.ok, false);
  assert.match(nanOutcome.reason ?? '', /not a valid amount/);

  const infOutcome = paymentCoversOrder({ paidAmount: Number.POSITIVE_INFINITY, paidCurrency: 'INR' }, 99900, 'INR');
  assert.equal(infOutcome.ok, false);
});

test('an invalid order amount is rejected', () => {
  const outcome = paymentCoversOrder({ paidAmount: 99900, paidCurrency: 'INR' }, Number.NaN, 'INR');
  assert.equal(outcome.ok, false);
  assert.match(outcome.reason ?? '', /not a valid amount/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
