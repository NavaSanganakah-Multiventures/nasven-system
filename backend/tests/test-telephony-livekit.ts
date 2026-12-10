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

function decodePayload(token: string): Record<string, any> {
  const part = token.split('.')[1];
  const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  return JSON.parse(json);
}

// --- LiveKit ---------------------------------------------------------------

test('livekitEnabled is true with the dev fallback keys', () => {
  assert.equal(livekitEnabled(), true);
});

test('room name is derived from the appointment token and sanitised', () => {
  assert.equal(roomForToken('CONS-ABC-123'), 'nasven-CONS-ABC-123');
  assert.equal(roomForToken('A/B C!'), 'nasven-ABC');
});

test('createLiveKitToken signs a room-scoped video grant', () => {
  const token = createLiveKitToken({
    room: 'nasven-TEST-1',
    identity: 'client-user-1',
    name: 'Test User',
    ttlSeconds: 600,
  });
  const claims = decodePayload(token);
  assert.equal(claims.iss, 'dev-only-livekit-key');
  assert.equal(claims.sub, 'client-user-1');
  assert.equal(claims.name, 'Test User');
  assert.equal(claims.video.room, 'nasven-TEST-1');
  assert.equal(claims.video.roomJoin, true);
  assert.equal(claims.video.canPublish, true);
  assert.equal(claims.video.canSubscribe, true);
  assert.ok(claims.exp - claims.iat === 600, 'ttl must be honoured');
});

test('astrologer tokens can be minted for the same room', () => {
  const client = createLiveKitToken({ room: 'nasven-X', identity: 'client-1' });
  const astro = createLiveKitToken({ room: 'nasven-X', identity: 'astrologer-1' });
  assert.equal(decodePayload(client).video.room, decodePayload(astro).video.room);
  assert.notEqual(decodePayload(client).sub, decodePayload(astro).sub);
});

// --- Razorpay dual accounts ------------------------------------------------

test('platform account is not configured without keys', () => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  assert.equal(razorpayConfigured('platform'), false);
});

test('astrology account uses its own key secret', () => {
  process.env.ASTROLOGY_RAZORPAY_KEY_ID = 'rzp_test_astro';
  process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = 'astro_secret';
  process.env.RAZORPAY_KEY_ID = 'rzp_test_platform';
  process.env.RAZORPAY_KEY_SECRET = 'platform_secret';
  assert.equal(razorpayConfigured('astrology'), true);
  assert.equal(razorpayConfigured('platform'), true);
  assert.equal(razorpayKeySecret('astrology'), 'astro_secret');
  assert.equal(razorpayKeySecret('platform'), 'platform_secret');
});

test('webhook secrets are separate per account', () => {
  process.env.RAZORPAY_WEBHOOK_SECRET = 'platform_webhook';
  process.env.ASTROLOGY_RAZORPAY_WEBHOOK_SECRET = 'astro_webhook';
  assert.equal(razorpayWebhookSecret('platform'), 'platform_webhook');
  assert.equal(razorpayWebhookSecret('astrology'), 'astro_webhook');
  assert.notEqual(razorpayWebhookSecret('platform'), razorpayWebhookSecret('astrology'));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
