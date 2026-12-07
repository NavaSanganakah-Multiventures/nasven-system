/**
 * Integration Test: Email ownership verification at registration.
 *
 * Runs against a live Core API (127.0.0.1:3000) with NODE_ENV=development,
 * where registration returns the generated code as `devOtp`.
 *
 * Regression guards:
 *  - registration creates an unverified account and issues no session/cookies;
 *  - login is refused with 403 EMAIL_NOT_VERIFIED until the code is confirmed;
 *  - a verification code cannot be guessed more than 5 times and is burned;
 *  - resend is throttled and a fresh code still verifies;
 *  - verifying once is enough (a second attempt is 409 ALREADY_VERIFIED);
 *  - only after verification does login return tokens.
 */
export {};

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
): Promise<{ status: number; json: any; headers: Headers }> {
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
  return { status: res.status, json, headers: res.headers };
}

async function main() {
  console.log('\n=========== EMAIL VERIFICATION SUITE ===========\n');
  const stamp = Date.now();
  const email = `email.verify.${stamp}@nasven.com`;
  const password = 'EmailVerify@12345';

  const reg = await req('/auth/register', {
    method: 'POST',
    body: { email, password, fullName: 'ईमेल सत्यापन परीक्षण' },
  });
  const devOtp = reg.json?.data?.devOtp;
  assert(reg.status === 201 && reg.json?.success, 'Registration succeeds (201)', String(reg.status));
  assert(
    reg.json?.data?.requiresEmailVerification === true,
    'Registration says verification is required'
  );
  assert(reg.json?.data?.tokens === undefined, 'Registration returns no tokens');
  assert(typeof devOtp === 'string' && /^\d{6}$/.test(devOtp), 'Registration issues a 6-digit code');
  const cookies = reg.headers.get('set-cookie') || '';
  assert(!cookies.includes('nasven_access_token'), 'Registration sets no session cookie');

  const blocked = await req('/auth/login', { method: 'POST', body: { email, password } });
  assert(
    blocked.status === 403 && blocked.json?.error?.code === 'EMAIL_NOT_VERIFIED',
    'Login before verification → 403 EMAIL_NOT_VERIFIED',
    `${blocked.status} ${blocked.json?.error?.code}`
  );

  const wrongOtp = devOtp === '000000' ? '111111' : '000000';
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await req('/auth/verify-email', {
      method: 'POST',
      body: { email, otp: wrongOtp },
    });
    assert(
      res.status === 400 && res.json?.error?.code === 'INVALID_OTP',
      `Verification attempt ${attempt}/5 → 400 INVALID_OTP`,
      `${res.status} ${res.json?.error?.code}`
    );
  }

  const capped = await req('/auth/verify-email', {
    method: 'POST',
    body: { email, otp: wrongOtp },
  });
  assert(
    capped.status === 429 && capped.json?.error?.code === 'TOO_MANY_ATTEMPTS',
    'Verification attempt 5/5 → 429 TOO_MANY_ATTEMPTS',
    `${capped.status} ${capped.json?.error?.code}`
  );

  const burned = await req('/auth/verify-email', {
    method: 'POST',
    body: { email, otp: devOtp },
  });
  assert(
    burned.status === 400 && burned.json?.error?.code === 'INVALID_OTP',
    'Correct code is burned after the attempt cap',
    `${burned.status} ${burned.json?.error?.code}`
  );

  const resent = await req('/auth/verify-email/resend', { method: 'POST', body: { email } });
  const freshOtp = resent.json?.data?.devOtp;
  assert(resent.status === 200 && resent.json?.data?.sent === true, 'Resend issues a fresh code');
  assert(typeof freshOtp === 'string' && /^\d{6}$/.test(freshOtp), 'Resend returns the new code');

  const throttled = await req('/auth/verify-email/resend', { method: 'POST', body: { email } });
  assert(
    throttled.status === 429 && throttled.json?.error?.code === 'RESEND_COOLDOWN',
    'Immediate resend → 429 RESEND_COOLDOWN',
    `${throttled.status} ${throttled.json?.error?.code}`
  );

  const verified = await req('/auth/verify-email', {
    method: 'POST',
    body: { email, otp: freshOtp },
  });
  assert(
    verified.status === 200 && verified.json?.data?.verified === true,
    'Fresh code verifies the email'
  );

  const again = await req('/auth/verify-email', {
    method: 'POST',
    body: { email, otp: freshOtp },
  });
  assert(
    again.status === 409 && again.json?.error?.code === 'ALREADY_VERIFIED',
    'Second verification → 409 ALREADY_VERIFIED',
    `${again.status} ${again.json?.error?.code}`
  );

  const login = await req('/auth/login', { method: 'POST', body: { email, password } });
  assert(
    login.status === 200 && Boolean(login.json?.data?.tokens?.accessToken),
    'Login after verification returns an access token',
    String(login.status)
  );

  // Unknown addresses must not be distinguishable through the resend endpoint.
  const unknown = await req('/auth/verify-email/resend', {
    method: 'POST',
    body: { email: `nobody.${stamp}@nasven.com` },
  });
  assert(
    unknown.status === 200 && unknown.json?.data?.sent === false,
    'Resend for an unknown address stays silent (200, sent=false)'
  );
}

main()
  .then(() => {
    console.log(`\n=== EMAIL VERIFICATION SUITE: ${passed} passed, ${failed} failed ===`);
    process.exit(failed === 0 ? 0 : 1);
  })
  .catch((err) => {
    console.error('Fatal:', err);
    process.exit(1);
  });
