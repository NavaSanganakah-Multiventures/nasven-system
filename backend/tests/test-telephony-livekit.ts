/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Telephony (LiveKit) + dual-account Razorpay unit tests.
 *
 * Run: npx tsx backend/tests/test-telephony-livekit.ts
 */

import assert from 'node:assert/strict';
import {
  createLiveKitToken,
  livekitEnabled,
  roomForToken,
} from '../services/core-api/src/modules/telephony/livekit.token';
import {
  razorpayConfigured,
  razorpayKeySecret,
  razorpayWebhookSecret,
} from '../services/core-api/src/modules/payments/razorpay.client';
import { verifyCheckoutPayment } from '../services/core-api/src/modules/payments/orders.service';
import { isValidRazorpayId, requireRazorpayId } from '../services/core-api/src/modules/payments/payment-ids';
import { productKindForAccount } from '../services/core-api/src/modules/payments/plan-account-scope';

let passed = 0;
let failed = 0;
const pending: Promise<void>[] = [];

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

/** Async variant: the assertion is awaited before the suite reports. */
function testAsync(name: string, fn: () => Promise<void>) {
  pending.push(
    (async () => {
      try {
        await fn();
        console.log(`[PASS] ${name}`);
        passed++;
      } catch (err) {
        console.error(`[FAIL] ${name}:`, (err as Error).message);
        failed++;
      }
    })()
  );
}

/** Set env vars for one test and always restore the previous values. */
function withEnv(vars: Record<string, string | undefined>, fn: () => void): void {
  const saved: Record<string, string | undefined> = {};
  for (const key of Object.keys(vars)) saved[key] = process.env[key];
  try {
    for (const [key, value] of Object.entries(vars)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    fn();
  } finally {
    for (const key of Object.keys(vars)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

function decodePayload(token: string): Record<string, unknown> {
  const part = token.split('.')[1];
  const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  return JSON.parse(json) as Record<string, unknown>;
}

// --- LiveKit ---------------------------------------------------------------

test('livekitEnabled is true with the dev fallback keys', () => {
  assert.strictEqual(livekitEnabled(), true);
});

test('room name is derived from the appointment token and sanitised', () => {
  assert.strictEqual(roomForToken('CONS-ABC-123'), 'nasven-CONS-ABC-123');
  assert.strictEqual(roomForToken('A/B C!'), 'nasven-ABC');
});

test('createLiveKitToken signs a room-scoped video grant', () => {
  const token = createLiveKitToken({
    room: 'nasven-TEST-1',
    identity: 'client-user-1',
    name: 'Test User',
    ttlSeconds: 600,
  });
  const claims = decodePayload(token) as Record<string, any>;
  assert.strictEqual(claims.iss, 'dev-only-livekit-key');
  assert.strictEqual(claims.sub, 'client-user-1');
  assert.strictEqual(claims.name, 'Test User');
  assert.strictEqual(claims.video.room, 'nasven-TEST-1');
  assert.strictEqual(claims.video.roomJoin, true);
  assert.strictEqual(claims.video.canPublish, true);
  assert.strictEqual(claims.video.canSubscribe, true);
  assert.strictEqual(claims.exp - claims.iat, 600);
});

test('astrologer tokens can be minted for the same room', () => {
  const client = decodePayload(createLiveKitToken({ room: 'nasven-X', identity: 'client-1' })) as Record<string, any>;
  const astro = decodePayload(createLiveKitToken({ room: 'nasven-X', identity: 'astrologer-1' })) as Record<string, any>;
  assert.strictEqual(client.video.room, astro.video.room);
  assert.notStrictEqual(client.sub, astro.sub);
});

// --- Razorpay dual accounts ------------------------------------------------

test('platform account is not configured without keys', () => {
  withEnv({ RAZORPAY_KEY_ID: undefined, RAZORPAY_KEY_SECRET: undefined }, () => {
    assert.strictEqual(razorpayConfigured('platform'), false);
  });
});

test('astrology account uses its own key secret', () => {
  withEnv(
    {
      ASTROLOGY_RAZORPAY_KEY_ID: 'rzp_test_astro',
      ASTROLOGY_RAZORPAY_KEY_SECRET: 'astro_secret',
      RAZORPAY_KEY_ID: 'rzp_test_platform',
      RAZORPAY_KEY_SECRET: 'platform_secret',
    },
    () => {
      assert.strictEqual(razorpayConfigured('astrology'), true);
      assert.strictEqual(razorpayConfigured('platform'), true);
      assert.strictEqual(razorpayKeySecret('astrology'), 'astro_secret');
      assert.strictEqual(razorpayKeySecret('platform'), 'platform_secret');
    }
  );
});

test('webhook secrets are separate per account', () => {
  withEnv(
    {
      RAZORPAY_WEBHOOK_SECRET: 'platform_webhook',
      ASTROLOGY_RAZORPAY_WEBHOOK_SECRET: 'astro_webhook',
    },
    () => {
      assert.strictEqual(razorpayWebhookSecret('platform'), 'platform_webhook');
      assert.strictEqual(razorpayWebhookSecret('astrology'), 'astro_webhook');
      assert.notStrictEqual(razorpayWebhookSecret('platform'), razorpayWebhookSecret('astrology'));
    }
  );
});

// --- Checkout id validation ------------------------------------------------

test('gateway id format is enforced', () => {
  assert.strictEqual(isValidRazorpayId('order', 'order_ABCDEF12'), true);
  assert.strictEqual(isValidRazorpayId('payment', 'pay_ABCDEF12'), true);
  assert.strictEqual(isValidRazorpayId('subscription', 'sub_ABCDEF12'), true);
  // Underscores are allowed — the gateway is free to use them and the repo's
  // own fixtures do.
  assert.strictEqual(isValidRazorpayId('payment', 'pay_IDEMP_1699999999'), true);
  assert.strictEqual(isValidRazorpayId('subscription', 'sub_master_org_01'), true);

  assert.strictEqual(isValidRazorpayId('order', 'order_123/../../v1/payments/pay_x'), false);
  assert.strictEqual(isValidRazorpayId('payment', 'pay_ABCDEF; DROP TABLE users;--'), false);
  assert.strictEqual(isValidRazorpayId('payment', 'pay_'), false);
  assert.strictEqual(isValidRazorpayId('payment', 'pay_ab'), false);
  assert.strictEqual(isValidRazorpayId('order', 'pay_ABCDEF12'), false);
  assert.strictEqual(isValidRazorpayId('subscription', 'sub_ABC/DEF'), false);
  assert.strictEqual(isValidRazorpayId('payment', 'pay_ABC DEF'), false);
  assert.strictEqual(isValidRazorpayId('payment', undefined), false);
});

test('requireRazorpayId rejects anything that is not a gateway id', () => {
  assert.strictEqual(requireRazorpayId('payment', ' pay_ABCDEF12 '), 'pay_ABCDEF12');
  assert.throws(() => requireRazorpayId('payment', 'pay_x/../y'), /Invalid Razorpay payment id format/);
  assert.throws(() => requireRazorpayId('order', ''), /Invalid Razorpay order id format/);
});

testAsync('checkout verification rejects malformed gateway ids before any network call', async () => {
  await assert.rejects(
    () =>
      verifyCheckoutPayment({
        razorpayOrderId: 'order_123/../../v1/payments/pay_x',
        razorpayPaymentId: 'pay_probe',
        razorpaySignature: '0'.repeat(64),
        account: 'platform',
      }),
    /Invalid Razorpay order id format/
  );
  await assert.rejects(
    () =>
      verifyCheckoutPayment({
        razorpayOrderId: 'order_ABCDEF',
        razorpayPaymentId: 'pay_ABCDEF; DROP TABLE users;--',
        razorpaySignature: '0'.repeat(64),
        account: 'platform',
      }),
    /Invalid Razorpay payment id format/
  );
});

async function main(): Promise<void> {
  await Promise.all(pending);
  test('each Razorpay account owns its own plan catalogue', () => {
  assert.strictEqual(productKindForAccount('astrology'), 'astrology_plan');
  assert.strictEqual(productKindForAccount('platform'), 'platform_plan');
  assert.notStrictEqual(
    productKindForAccount('astrology'),
    productKindForAccount('platform'),
    'the two accounts must not share a catalogue'
  );
});

console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

void main();
