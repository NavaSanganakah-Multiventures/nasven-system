/**
 * Integration Test: Brute-force caps for password-reset OTPs and login.
 *
 * Runs against a live Core API (127.0.0.1:3000) with NODE_ENV=development,
 * where /auth/forgot-password returns the generated code as `devOtp`.
 *
 * Regression guards:
 *  - a 6-digit reset code cannot be guessed more than 5 times;
 *  - after the cap the code is burned, so even the correct code is refused;
 *  - the identifier lockout survives reissue (fresh code rejected while locked);
 *  - five failed logins lock the identifier durably (DB-backed counter).
 */
export {};

import { db } from '../services/core-api/src/core/db/pool';
import { checkReservationContract, checkReservationPostgres } from './test-core-rate-limit-reservation';

const BASE = 'http://127.0.0.1:3000/api/v1';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

async function req(
  path: string,
  options: { method?: string; body?: any } = {}
): Promise<{ status: number; json: any }> {
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function register(email: string, password: string) {
  const reg = await req('/auth/student/register', {
    method: 'POST',
    body: { email, password, fullName: 'प्रयास सीमा परीक्षण' },
  });
  // Registration issues no session until the address is proven; the reset and
  // lockout checks below need a verified account.
  if (reg.status === 201 && reg.json?.data?.devOtp) {
    await req('/auth/verify-email', {
      method: 'POST',
      body: { email, otp: reg.json.data.devOtp },
    });
  }
  return reg;
}

async function requestResetCode(email: string): Promise<string | null> {
  const res = await req('/auth/forgot-password', { method: 'POST', body: { email } });
  if (res.status !== 200) return null;
  const otp = res.json?.data?.devOtp;
  return typeof otp === 'string' ? otp : null;
}

async function runAttemptCapSuite() {
  await checkReservationContract();
  await checkReservationPostgres();
  console.log('\n=========== AUTH ATTEMPT CAP SUITE ===========\n');
  const stamp = Date.now();
  const email = `attempt.cap.${stamp}@nasven.com`;
  const pass = 'AttemptCap@12345';
  const nextPass = 'AttemptCap@67890';

  const reg = await register(email, pass);
  assert(reg.status === 201 && reg.json?.success, 'Setup: register reset-cap user');

  const otp = await requestResetCode(email);
  assert(
    typeof otp === 'string' && otp.length === 6,
    'POST /auth/forgot-password returns a 6-digit dev code',
    JSON.stringify(otp)
  );
  if (!otp) {
    console.error('Cannot continue reset-cap checks without a generated code.');
    return;
  }

  const wrongOtp = otp === '000000' ? '111111' : '000000';

  // Attempts 1-4 are counted but still report a plain invalid code.
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await req('/auth/reset-password', {
      method: 'POST',
      body: { email, otp: wrongOtp, newPassword: nextPass },
    });
    assert(
      res.status === 400 && res.json?.error?.code === 'INVALID_OTP',
      `Reset attempt ${attempt}/5 → 400 INVALID_OTP`,
      `${res.status} ${res.json?.error?.code}`
    );
  }

  // The fifth wrong guess exhausts the code and reports the cap.
  const capped = await req('/auth/reset-password', {
    method: 'POST',
    body: { email, otp: wrongOtp, newPassword: nextPass },
  });
  assert(
    capped.status === 429 && capped.json?.error?.code === 'TOO_MANY_ATTEMPTS',
    'Reset attempt 5/5 → 429 TOO_MANY_ATTEMPTS',
    `${capped.status} ${capped.json?.error?.code}`
  );

  // The correct code must no longer work once the cap has been reached.
  const burned = await req('/auth/reset-password', {
    method: 'POST',
    body: { email, otp, newPassword: nextPass },
  });
  assert(
    burned.status === 400 && burned.json?.error?.code === 'INVALID_OTP',
    'Correct code is burned after the attempt cap',
    `${burned.status} ${burned.json?.error?.code}`
  );

  // A freshly requested code does NOT lift the identifier lockout: the
  // durable limiter recorded the five failures against the email, so even a
  // correct fresh code is refused while locked (the locked attempt also
  // consumes that code). This is what stops forgot-password cycling from
  // resetting the guess budget.
  const freshOtp = await requestResetCode(email);
  assert(typeof freshOtp === 'string' && freshOtp.length === 6, 'Fresh reset code issued');
  if (freshOtp) {
    const locked = await req('/auth/reset-password', {
      method: 'POST',
      body: { email, otp: freshOtp, newPassword: nextPass },
    });
    assert(
      locked.status === 429 && locked.json?.error?.code === 'TOO_MANY_ATTEMPTS',
      'Fresh code is refused while the identifier is locked out',
      `${locked.status} ${locked.json?.error?.code}`
    );

    // Simulate the lockout window passing, then a new code resets cleanly.
    // No catch: the suite runs against the real DB in CI (step env wired);
    // a silent mock fallback here would no-op and mask the lockout state.
    const cleared = await db.query('DELETE FROM login_attempts WHERE identifier = $1', [email]);
    assert((cleared.rowCount ?? 0) >= 1, 'Lockout row cleared for the retry');
    const retryOtp = await requestResetCode(email);
    assert(typeof retryOtp === 'string' && retryOtp.length === 6, 'Reset code issued after lockout cleared');
    if (retryOtp) {
      const reset = await req('/auth/reset-password', {
        method: 'POST',
        body: { email, otp: retryOtp, newPassword: nextPass },
      });
      assert(reset.status === 200 && reset.json?.success, 'Fresh code resets the password after lockout');

      const relogin = await req('/auth/login', { method: 'POST', body: { email, password: nextPass } });
      assert(relogin.status === 200 && relogin.json?.success, 'New password can log in');
    }
  }

  // Login lockout: five failures lock the identifier on the shared store.
  const lockEmail = `attempt.lock.${stamp}@nasven.com`;
  const lockReg = await register(lockEmail, pass);
  assert(lockReg.status === 201 && lockReg.json?.success, 'Setup: register lockout user');

  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await req('/auth/login', {
      method: 'POST',
      body: { email: lockEmail, password: 'definitely-wrong' },
    });
    assert(res.status === 401, `Login failure ${attempt}/5 → 401`, String(res.status));
  }

  const locked = await req('/auth/login', {
    method: 'POST',
    body: { email: lockEmail, password: pass },
  });
  assert(
    locked.status === 429 && locked.json?.error?.code === 'ACCOUNT_LOCKED',
    'Sixth login attempt → 429 ACCOUNT_LOCKED',
    `${locked.status} ${locked.json?.error?.code}`
  );
}

runAttemptCapSuite()
  .then(() => {
    console.log(`\n=== ATTEMPT CAP SUITE: ${passed} passed, ${failed} failed ===`);
    process.exit(failed === 0 ? 0 : 1);
  })
  .catch((err) => {
    console.error('Fatal:', err);
    process.exit(1);
  });
