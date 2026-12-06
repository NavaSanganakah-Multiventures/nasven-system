/**
 * Authentication hardening regression tests.
 * Run with: npx tsx backend/tests/test-auth-hardening.ts
 */
import { LoginRateLimiter } from '../services/core-api/src/core/security/login-rate-limiter';
import { resolveTwoFactorMethod } from '../services/core-api/src/modules/auth/two-factor-method';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string): void {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed += 1;
  } else {
    console.error(`[FAIL] ${name}`);
    failed += 1;
  }
}

function testRollingLoginWindow(): void {
  console.log('\n--- Rolling login rate-limit window ---');
  const originalNow = Date.now;
  let now = 1_800_000_000_000;
  Date.now = () => now;

  const identifier = ' rate-limit.audit@example.com ';
  try {
    assert(!LoginRateLimiter.checkLockout(identifier).locked, 'new identifier is not locked');

    LoginRateLimiter.recordFailure(identifier);
    now += 14 * 60 * 1000;
    LoginRateLimiter.recordFailure(identifier);

    // The first failure is now outside the rolling window, but the second is
    // still recent. A timer created by the first failure must not erase it.
    now += 2 * 60 * 1000;
    assert(!LoginRateLimiter.checkLockout(identifier).locked, 'only expired failures are discarded');

    LoginRateLimiter.recordFailure(identifier);
    LoginRateLimiter.recordFailure(identifier);
    LoginRateLimiter.recordFailure(identifier);
    assert(!LoginRateLimiter.checkLockout(identifier).locked, 'four recent failures do not lock');

    const fifth = LoginRateLimiter.recordFailure(identifier);
    assert(fifth.isNowLocked, 'fifth failure inside rolling window locks the identifier');
    const lockout = LoginRateLimiter.checkLockout(identifier);
    assert(lockout.locked && Boolean(lockout.waitSeconds), 'lockout reports remaining wait time');

    now += 15 * 60 * 1000 + 1;
    assert(!LoginRateLimiter.checkLockout(identifier).locked, 'lockout expires after its duration');

    LoginRateLimiter.recordFailure(identifier.toUpperCase());
    for (let i = 0; i < 4; i += 1) {
      LoginRateLimiter.recordFailure(identifier.toLowerCase());
    }
    assert(LoginRateLimiter.checkLockout(identifier).locked, 'identifiers are normalised consistently');

    LoginRateLimiter.recordSuccess(identifier);
    assert(!LoginRateLimiter.checkLockout(identifier).locked, 'successful login clears failures');
  } finally {
    Date.now = originalNow;
    LoginRateLimiter.recordSuccess(identifier);
  }
}

function testTwoFactorMethodValidation(): void {
  console.log('\n--- Two-factor method validation ---');
  assert(resolveTwoFactorMethod() === 'EMAIL_OTP', 'missing method defaults to email OTP');
  assert(resolveTwoFactorMethod(' email_otp ') === 'EMAIL_OTP', 'email OTP is normalised');

  let rejectedTotp = false;
  try {
    resolveTwoFactorMethod('TOTP');
  } catch {
    rejectedTotp = true;
  }
  assert(rejectedTotp, 'TOTP is rejected until its enrollment and verification flow exists');

  let rejectedUnknown = false;
  try {
    resolveTwoFactorMethod('SMS');
  } catch {
    rejectedUnknown = true;
  }
  assert(rejectedUnknown, 'unknown 2FA methods are rejected');
}

function run(): void {
  console.log('\n===== AUTHENTICATION HARDENING TESTS =====');
  testRollingLoginWindow();
  testTwoFactorMethodValidation();
  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run();
