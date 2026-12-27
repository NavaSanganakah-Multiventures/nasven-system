import assert from 'node:assert/strict';
import { publicBillingFailure } from '../services/core-api/src/modules/astrology/billing-error-response';

assert.deepEqual(publicBillingFailure(new Error('Razorpay is not configured')), {
  status: 503,
  message: 'Razorpay is not configured',
});

for (const error of [
  new Error('gateway response contained card_token=private'),
  new Error('Razorpay is not configured: token=private'),
  { message: 'Razorpay is not configured' },
]) {
  assert.deepEqual(publicBillingFailure(error), {
    status: 400,
    message: 'Billing request could not be completed.',
  });
}

console.log('Astrology billing exception redaction: 4 passed, 0 failed');
