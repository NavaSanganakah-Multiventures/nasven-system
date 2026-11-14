/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Public Site API — inquiry and OTP sign-in
 *
 * These are the three routes www.nasven.com actually calls. Before PR #164 they
 * existed only in a Cloudflare worker production never ran, so both forms failed
 * silently. This suite pins the contract the frontend depends on:
 *
 *   1. Every route is mounted (no 404).
 *   2. Every failure is JSON in the shape { success: false, error: { code, message } }
 *      — the frontend reads error.message, then error as a string.
 *   3. Validation rejects bad input before any database or email work happens.
 *   4. CORS allows nasven.com and blocks an unknown origin.
 *
 * What this suite does NOT cover, stated plainly:
 *   - A successful OTP send/verify round trip. It needs SMTP and a real mailbox.
 *   - A successful inquiry insert, unless USE_REAL_DB=true is set (the in-memory
 *     mock store does not emulate RETURNING on these tables).
 *
 * Run: npx tsx backend/tests/test-public-site-api.ts
 *      USE_REAL_DB=true NODE_ENV=test npx tsx backend/tests/test-public-site-api.ts
 */

import { app } from '../services/core-api/src/index';
import { OtpSendLimiter } from '../services/core-api/src/modules/public/otp-send-limiter';

let passed = 0;
let failed = 0;
let skipped = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} — ${detail || 'assertion failed'}`);
    failed++;
  }
}

function skip(testName: string, why: string) {
  console.log(`[SKIP] ${testName} — ${why}`);
  skipped++;
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

interface JsonResult {
  status: number;
  data: unknown;
  res: Response;
}

async function postJson(path: string, body: unknown, extra: Record<string, string> = {}): Promise<JsonResult> {
  const res = await app.request(path, {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...extra },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const data: unknown = await res.json().catch(() => null);
  return { status: res.status, data, res };
}

function errorOf(data: unknown): { code?: unknown; message?: unknown } | null {
  if (typeof data !== 'object' || data === null) return null;
  const error = (data as { error?: unknown }).error;
  return typeof error === 'object' && error !== null ? (error as { code?: unknown; message?: unknown }) : null;
}

function errorCode(data: unknown): unknown {
  return errorOf(data)?.code;
}

/**
 * The frontend reads error.message. A bare string error, or an error object
 * without both fields, would break it — so this guard is deliberately strict.
 */
function hasErrorContract(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) return false;
  if ((data as { success?: unknown }).success !== false) return false;
  const error = errorOf(data);
  return typeof error?.code === 'string' && typeof error?.message === 'string' && error.message.length > 0;
}

async function main() {
  const INQUIRY = '/api/v1/public/inquiry';
  const OTP_SEND = '/api/v1/public/auth/otp/send';
  const OTP_VERIFY = '/api/v1/public/auth/otp/verify';

  // 1. Mounted, not 404 — every route, not just the first one ---------------
  for (const [name, path] of [
    ['inquiry', INQUIRY],
    ['otp send', OTP_SEND],
    ['otp verify', OTP_VERIFY],
  ] as const) {
    const mounted = await postJson(path, {});
    assert(mounted.status !== 404, `${name} route is mounted`, `got ${mounted.status}`);
  }

  // 2. Inquiry validation ----------------------------------------------------
  const brokenJson = await postJson(INQUIRY, '{ not json');
  assert(
    brokenJson.status === 400 && errorCode(brokenJson.data) === 'INVALID_JSON',
    'inquiry rejects a non-JSON body with INVALID_JSON',
    `status ${brokenJson.status}`
  );

  const noName = await postJson(INQUIRY, { email: 'someone@example.com' });
  assert(
    noName.status === 400 && errorCode(noName.data) === 'NAME_REQUIRED',
    'inquiry requires a name',
    `status ${noName.status}`
  );

  const badEmail = await postJson(INQUIRY, { name: 'Test', email: 'not-an-email' });
  assert(
    badEmail.status === 400 && errorCode(badEmail.data) === 'EMAIL_INVALID',
    'inquiry rejects a malformed email',
    `status ${badEmail.status}`
  );

  // 3. OTP validation --------------------------------------------------------
  const otpBadEmail = await postJson(OTP_SEND, { email: 'nope' });
  assert(
    otpBadEmail.status === 400 && errorCode(otpBadEmail.data) === 'EMAIL_INVALID',
    'otp send rejects a malformed email',
    `status ${otpBadEmail.status}`
  );

  const otpBadCode = await postJson(OTP_VERIFY, { email: 'someone@example.com', otp: '12' });
  assert(
    otpBadCode.status === 400 && errorCode(otpBadCode.data) === 'OTP_INVALID_FORMAT',
    'otp verify requires exactly 6 digits',
    `status ${otpBadCode.status}`
  );

  // 4. Error contract — every failure above must be parseable by the frontend
  for (const [name, result] of [
    ['inquiry', badEmail],
    ['otp send', otpBadEmail],
    ['otp verify', otpBadCode],
  ] as const) {
    assert(hasErrorContract(result.data), `${name} error matches { success, error: { code, message } }`);
  }

  // 5. OTP send rate limiting ------------------------------------------------
  // The per-email cooldown in PublicSiteService stops one mailbox being
  // hammered. These two caps stop one client from mailing an unbounded number
  // of *different* addresses, which is what turns the route into a spam relay.
  {
    OtpSendLimiter.reset();
    const oneIp = { 'x-real-ip': '203.0.113.7' };
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const attempt = await postJson(OTP_SEND, { email: `ratelimit-${i}@example.com` }, oneIp);
      statuses.push(attempt.status);
    }
    assert(
      statuses[3] === 429,
      'otp send: the 4th request from one IP in the window is throttled',
      `statuses ${statuses.join(', ')}`
    );

    const throttled = await postJson(OTP_SEND, { email: 'ratelimit-after@example.com' }, oneIp);
    assert(
      errorCode(throttled.data) === 'RATE_LIMITED_IP',
      'otp send: throttle returns the RATE_LIMITED_IP code the frontend can show',
      JSON.stringify(throttled.data)
    );
    assert(
      hasErrorContract(throttled.data),
      'otp send: throttle error matches { success, error: { code, message } }'
    );
    assert(
      Boolean(throttled.res.headers.get('retry-after')),
      'otp send: throttle sends a Retry-After header'
    );

    const otherIp = await postJson(OTP_SEND, { email: 'other-ip@example.com' }, { 'x-real-ip': '203.0.113.8' });
    assert(
      otherIp.status !== 429,
      'otp send: a different IP is not affected by another IP being throttled',
      `got ${otherIp.status}`
    );

    // Global cap: rotate IPs so only the server-wide window can trip.
    OtpSendLimiter.reset();
    let lastStatus = 0;
    for (let i = 0; i < 51; i++) {
      const attempt = await postJson(
        OTP_SEND,
        { email: `global-${i}@example.com` },
        { 'x-real-ip': `198.51.100.${(i % 200) + 1}` }
      );
      lastStatus = attempt.status;
    }
    assert(
      lastStatus === 429,
      'otp send: the server-wide cap trips on the 51st send in the window',
      `last status ${lastStatus}`
    );
    OtpSendLimiter.reset();
  }

  // 6. CORS ------------------------------------------------------------------
  const allowed = await app.request(INQUIRY, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://www.nasven.com',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert(
    allowed.status === 204 && allowed.headers.get('access-control-allow-origin') === 'https://www.nasven.com',
    'CORS preflight from www.nasven.com is allowed',
    `status ${allowed.status}`
  );

  const blocked = await app.request(INQUIRY, {
    method: 'OPTIONS',
    headers: { Origin: 'https://evil.example.com', 'Access-Control-Request-Method': 'POST' },
  });
  assert(blocked.status === 403, 'CORS preflight from an unknown origin is blocked', `status ${blocked.status}`);

  // 6. Database-backed path — only with a real database ----------------------
  if (process.env.USE_REAL_DB === 'true') {
    const created = await postJson(INQUIRY, {
      name: 'Public API test',
      email: 'test@example.com',
      subject: 'Integration test',
      message: 'Created by backend/tests/test-public-site-api.ts',
    });
    assert(
      created.status === 201 && created.data !== null && (created.data as any)?.success === true && !!(created.data as any)?.data?.id,
      'inquiry is stored when a real database is connected',
      `status ${created.status}`
    );
  } else {
    skip('inquiry insert', 'set USE_REAL_DB=true and connect a database to run this');
    skip('otp send + verify round trip', 'needs SMTP and a real mailbox');
  }

  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FAIL] suite crashed —', err);
  process.exit(1);
});
