/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Astrology Consultancy & Appointment Booking
 *
 * Verifies route mounting, input validation contracts, auth/admin guards,
 * and (when USE_REAL_DB=true) full booking, CRM mesh link, tracking,
 * slot conflict protection, and superadmin confirmation lifecycle.
 */

import { app } from '../services/core-api/src/index';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';

let passed = 0;
let failed = 0;
let skipped = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} — ${detail || 'assertion failed'}`);
    failed++;
  }
}

function skip(name: string, why: string) {
  console.log(`[SKIP] ${name} — ${why}`);
  skipped++;
}

function decodeJwtPayload(token: string): Record<string, any> {
  const part = token.split('.')[1] || '';
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

async function req(
  path: string,
  options: { method?: string; token?: string; body?: unknown; extraHeaders?: Record<string, string> } = {}
): Promise<{ status: number; json: any; headers: Headers }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(options.extraHeaders || {}) };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await app.request(path, {
    method: options.method || 'GET',
    headers,
    body:
      options.body === undefined
        ? undefined
        : typeof options.body === 'string'
          ? options.body
          : JSON.stringify(options.body),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, headers: res.headers };
}

async function main() {
  const BASE = '/api/v1/astrology/consultations';

  // 1. Validation & route mount checks (no DB required)
  const badJson = await req(BASE, { method: 'POST', body: '{bad-json' });
  assert(
    badJson.status === 400 && badJson.json?.error?.code === 'INVALID_JSON',
    'POST /consultations rejects malformed JSON with INVALID_JSON'
  );

  const badName = await req(BASE, {
    method: 'POST',
    body: { clientName: 'A', phone: '9876543210', preferredDate: '2026-12-15', preferredSlot: '10:00 AM' },
  });
  assert(
    badName.status === 400 && badName.json?.error?.code === 'INVALID_NAME',
    'POST /consultations rejects too-short clientName'
  );

  const badPhone = await req(BASE, {
    method: 'POST',
    body: { clientName: 'Raghav', phone: '123', preferredDate: '2026-12-15', preferredSlot: '10:00 AM' },
  });
  assert(
    badPhone.status === 400 && badPhone.json?.error?.code === 'INVALID_PHONE',
    'POST /consultations rejects invalid phone'
  );

  const badEmail = await req(BASE, {
    method: 'POST',
    body: {
      clientName: 'Raghav',
      phone: '9876543210',
      email: 'not-an-email',
      preferredDate: '2026-12-15',
      preferredSlot: '10:00 AM',
    },
  });
  assert(
    badEmail.status === 400 && badEmail.json?.error?.code === 'INVALID_EMAIL',
    'POST /consultations rejects malformed email'
  );

  const badSlot = await req(BASE, {
    method: 'POST',
    body: { clientName: 'Raghav', phone: '9876543210', preferredDate: '2026-12-15', preferredSlot: '02:00 AM' },
  });
  assert(
    badSlot.status === 400 && badSlot.json?.error?.code === 'INVALID_SLOT',
    'POST /consultations rejects unknown time slot'
  );

  const badAvail = await req(`${BASE}/availability?date=bad-date`);
  assert(
    badAvail.status === 400 && badAvail.json?.error?.code === 'INVALID_DATE',
    'GET /consultations/availability validates YYYY-MM-DD'
  );

  // The acharypdt site shares this API; only known origin sites may book.
  const badSource = await req(BASE, {
    method: 'POST',
    body: {
      clientName: 'Raghav',
      phone: '9876543210',
      preferredDate: '2026-12-15',
      preferredSlot: '10:00 AM',
      sourceChannel: 'telegram',
    },
  });
  assert(
    badSource.status === 400 && badSource.json?.error?.code === 'INVALID_SOURCE_CHANNEL',
    'POST /consultations rejects an unknown sourceChannel'
  );

  const corsOk = await req(`${BASE}/availability?date=2026-12-15`, {
    method: 'OPTIONS',
    extraHeaders: { Origin: 'https://www.acharypdt.com', 'Access-Control-Request-Method': 'GET' },
  });
  assert(
    corsOk.status === 204 &&
      corsOk.headers.get('access-control-allow-origin') === 'https://www.acharypdt.com',
    'CORS preflight from www.acharypdt.com is allowed (shared booking API)'
  );

  const corsBad = await req(`${BASE}/availability?date=2026-12-15`, {
    method: 'OPTIONS',
    extraHeaders: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' },
  });
  assert(
    corsBad.status === 403 && corsBad.json?.error?.code === 'ORIGIN_FORBIDDEN',
    'CORS preflight from an unknown origin stays blocked'
  );

  // 2. Auth boundary checks
  const mineNoAuth = await req(`${BASE}/mine`);
  assert(mineNoAuth.status === 401, 'GET /consultations/mine without token -> 401');

  const adminNoAuth = await req(`${BASE}/admin`);
  assert(adminNoAuth.status === 401, 'GET /consultations/admin without token -> 401');

  const adminPatchNoAuth = await req(`${BASE}/admin/00000000-0000-0000-0000-000000000099`, {
    method: 'PATCH',
    body: { status: 'CONFIRMED' },
  });
  assert(adminPatchNoAuth.status === 401, 'PATCH /consultations/admin/:id without token -> 401');

  const regenNoAuth = await req('/api/v1/astrology/profile/api-key/regenerate', { method: 'POST' });
  assert(regenNoAuth.status === 401, 'POST /profile/api-key/regenerate without token -> 401');

  // Error reports are public by design (browser telemetry) but throttled:
  // malformed JSON is a clean 400, and repeat reports from one IP lock out.
  const badReport = await req('/api/v1/astrology/admin/report-error', { method: 'POST', body: '{bad-json' });
  assert(
    badReport.status === 400 && badReport.json?.error?.code === 'INVALID_JSON',
    'POST /admin/report-error rejects malformed JSON with 400'
  );

  const reportStatuses: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    const r = await req('/api/v1/astrology/admin/report-error', {
      method: 'POST',
      body: { message: 'probe error', url: 'https://astrology.nasven.com/tools/astro', source: 'test', lineno: 1, colno: 2 },
    });
    reportStatuses.push(r.status);
  }
  assert(
    reportStatuses.slice(0, 5).every((s) => s === 200) && reportStatuses[5] === 429,
    'POST /admin/report-error throttles repeat reports from one IP (429 after 5)',
    `statuses=${reportStatuses.join(',')}`
  );

  // Every issuance path binds a sessionId, so a correctly signed token with
  // none can only be forged or stale: the session guard must refuse it before
  // any user lookup (works without a DB user).
  const sessionless = CryptoEngine.signAccessToken({
    userId: '00000000-0000-0000-0000-000000000099',
    email: 'ghost@nasven.com',
  });
  const sessionlessRes = await req('/api/v1/astrology/profile', { token: sessionless });
  assert(
    sessionlessRes.status === 401 && sessionlessRes.json?.error?.code === 'SESSION_REQUIRED',
    'Session-less access token -> 401 SESSION_REQUIRED on astrology user routes',
    `status=${sessionlessRes.status} body=${JSON.stringify(sessionlessRes.json)}`
  );

  // 3. Full database-backed round trip
  if (process.env.USE_REAL_DB === 'true') {
    const servicesRes = await req(`${BASE}/services`);
    assert(
      servicesRes.status === 200 &&
        servicesRes.json?.success &&
        Array.isArray(servicesRes.json?.data?.services) &&
        servicesRes.json.data.services.length >= 1,
      'GET /consultations/services returns seeded packages'
    );

    const testDate = '2027-01-15';
    const guestPhone = '+919876543210';
    const created = await req(BASE, {
      method: 'POST',
      body: {
        serviceSlug: 'initial-callback',
        clientName: 'राघव शर्मा',
        phone: guestPhone,
        email: 'raghav.consult@example.com',
        birthDate: '1994-05-12',
        birthTime: '08:30',
        birthPlace: 'Bhopal',
        topic: 'करियर विचार',
        consultationMode: 'call',
        preferredDate: testDate,
        preferredSlot: '11:00 AM',
      },
    });
    const appt = created.json?.data?.appointment;
    assert(
      created.status === 201 &&
        /^CONS-\d{4}-[0-9A-F]{12}$/.test(appt?.token || '') &&
        Boolean(appt?.client_name && appt?.phone),
      'POST /consultations (guest) -> 201 with high-entropy CONS token & direct client contact fields',
      `status=${created.status} token=${appt?.token}`
    );

    const trackUnknown = await req(`${BASE}/track/CONS-2026-000000000000?phoneLast4=1234`);
    assert(trackUnknown.status === 403, 'GET /consultations/track returns 403 uniformly for unknown token');

    const trackForbidden = await req(`${BASE}/track/${appt.token}?phoneLast4=9999`);
    assert(trackForbidden.status === 403, 'GET /consultations/track rejects wrong phoneLast4 with 403');

    const trackOk = await req(`${BASE}/track/${appt.token}?phoneLast4=3210`);
    assert(
      trackOk.status === 200 && trackOk.json?.data?.appointment?.token === appt.token,
      'GET /consultations/track succeeds with matching phoneLast4'
    );

    // The Acharya PDT site books into this same table (one shared calendar);
    // its origin is recorded so the admin queue can show where it came from.
    const acharyaBooking = await req(BASE, {
      method: 'POST',
      body: {
        serviceSlug: 'kundli-vichar',
        clientName: 'Acharya Site Visitor',
        phone: '9822223333',
        email: 'visitor@acharypdt.example',
        consultationMode: 'call',
        sourceChannel: 'acharypdt',
        preferredDate: testDate,
        preferredSlot: '12:00 PM',
      },
    });
    assert(
      acharyaBooking.status === 201 &&
        acharyaBooking.json?.data?.appointment?.source_channel === 'acharypdt',
      'Booking with sourceChannel=acharypdt lands in the same table tagged acharypdt',
      `status=${acharyaBooking.status} body=${JSON.stringify(acharyaBooking.json)}`
    );

    // Normal registered user must be blocked from superadmin endpoints, allowed on /mine
    const userEmail = `consult.user.${Date.now()}@nasven.com`;
    const userReg = await req('/api/v1/auth/register', {
      method: 'POST',
      body: { fullName: 'Consult User', email: userEmail, password: 'UserPass@123' },
    });
    const userVerify = await req('/api/v1/auth/verify-email', {
      method: 'POST',
      body: { email: userEmail, otp: userReg.json?.data?.devOtp },
    });
    assert(userVerify.status === 200, 'Consultation test user verified their email');
    const userLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: { email: userEmail, password: 'UserPass@123' },
    });
    const userToken = userLogin.json?.data?.tokens?.accessToken as string;
    assert(Boolean(userToken), 'Normal user logged in for appointment check');

    const userBooking = await req(BASE, {
      method: 'POST',
      token: userToken,
      body: {
        serviceSlug: 'kundli-vichar',
        clientName: 'Consult User',
        phone: '9811112222',
        consultationMode: 'video',
        preferredDate: testDate,
        preferredSlot: '03:00 PM',
      },
    });
    assert(userBooking.status === 201, 'Authenticated user booking -> 201');

    const paidAppt = userBooking.json?.data?.appointment;
    const verifyWithoutOrder = await req(`${BASE}/${paidAppt?.id}/verify-payment`, {
      method: 'POST',
      body: {
        token: paidAppt?.token,
        // Well-formed but unknown gateway ids: the order simply does not
        // exist, which is what this case is about.
        razorpayOrderId: 'order_fake_123',
        razorpayPaymentId: 'pay_fake_123',
        razorpaySignature: 'sig_fake_123',
      },
    });
    assert(
      verifyWithoutOrder.status === 400 && verifyWithoutOrder.json?.error?.code === 'NO_PENDING_ORDER',
      'POST /verify-payment without initiated order rejects with 400 NO_PENDING_ORDER',
      `status=${verifyWithoutOrder.status} body=${JSON.stringify(verifyWithoutOrder.json)}`
    );

    const mineRes = await req(`${BASE}/mine`, { token: userToken });
    assert(
      mineRes.status === 200 &&
        Array.isArray(mineRes.json?.data?.appointments) &&
        mineRes.json.data.appointments.some((a: any) => a.id === userBooking.json?.data?.appointment?.id),
      'GET /consultations/mine includes authenticated user booking'
    );

    const adminForbidden = await req(`${BASE}/admin`, { token: userToken });
    assert(adminForbidden.status === 403, 'GET /consultations/admin rejects non-superadmin with 403');

    // Org-switch must re-issue a token bound to the SAME session: a
    // session-less switch token would escape revocation and inactivity expiry.
    const masterOrgId = '00000000-0000-0000-0000-000000000001';
    const switched = await req('/api/v1/auth/switch-org', {
      method: 'POST',
      token: userToken,
      body: { orgId: masterOrgId },
    });
    const switchedToken: string | undefined = switched.json?.data?.accessToken;
    const switchedSession = switchedToken ? decodeJwtPayload(switchedToken)?.sessionId : undefined;
    const loginSession = decodeJwtPayload(userToken)?.sessionId;
    assert(
      switched.status === 200 && Boolean(switchedSession) && switchedSession === loginSession,
      'POST /auth/switch-org issues a token bound to the current session',
      `status=${switched.status} body=${JSON.stringify(switched.json)}`
    );
    const profileSwitched = await req('/api/v1/astrology/profile', { token: switchedToken });
    assert(profileSwitched.status === 200, 'Switched-org token works on astrology user routes');

    // The superadmin gate rechecks the database: a forged isSuperAdmin claim
    // stapled onto a real non-superadmin session must still be refused.
    const forgedClaims = decodeJwtPayload(userToken);
    const forgedSuperadmin = CryptoEngine.signAccessToken({
      userId: forgedClaims.userId,
      email: forgedClaims.email,
      sessionId: forgedClaims.sessionId,
      orgId: forgedClaims.orgId,
      role: 'OWNER',
      permissions: ['*'],
      isSuperAdmin: true,
    });
    const forgedAdmin = await req(`${BASE}/admin`, { token: forgedSuperadmin });
    assert(
      forgedAdmin.status === 403 && forgedAdmin.json?.error?.code === 'FORBIDDEN_SUPERADMIN_ONLY',
      'Forged isSuperAdmin claim on a non-superadmin session -> 403 (DB recheck)',
      `status=${forgedAdmin.status} body=${JSON.stringify(forgedAdmin.json)}`
    );

    // Superadmin login confirms slot and blocks double booking
    const adminLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'dheetantra@nasven.com', password: process.env.CI_ADMIN_PASSWORD || '' },
    });
    const adminToken = adminLogin.json?.data?.tokens?.accessToken as string;
    assert(Boolean(adminToken), 'Master Admin logged in');

    const confirmed = await req(`${BASE}/admin/${appt.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'CONFIRMED', meetingLink: 'https://meet.nasven.com/cons-test' },
    });
    assert(
      confirmed.status === 200 && confirmed.json?.data?.appointment?.status === 'CONFIRMED',
      'PATCH /consultations/admin/:id confirms appointment',
      `status=${confirmed.status} body=${JSON.stringify(confirmed.json)}`
    );

    const availAfter = await req(`${BASE}/availability?date=${testDate}`);
    const slotRow = availAfter.json?.data?.slots?.find((s: any) => s.slot === '11:00 AM');
    assert(
      slotRow && slotRow.available === false,
      'Confirmed slot becomes unavailable in availability API',
      `slot=${JSON.stringify(slotRow)}`
    );

    const doubleBook = await req(BASE, {
      method: 'POST',
      body: {
        serviceSlug: 'initial-callback',
        clientName: 'Duplicate Check',
        phone: '9899990000',
        consultationMode: 'call',
        preferredDate: testDate,
        preferredSlot: '11:00 AM',
      },
    });
    assert(
      doubleBook.status === 409,
      'Booking already confirmed slot fails with 409 SLOT_UNAVAILABLE',
      `status=${doubleBook.status} body=${JSON.stringify(doubleBook.json)}`
    );

    // After logout the old access token's signature still verifies, but its
    // session is gone: optional-auth booking must degrade to guest and NOT
    // link the appointment to the account.
    const revokedEmail = `consult.revoked.${Date.now()}@nasven.com`;
    const revokedReg = await req('/api/v1/auth/register', {
      method: 'POST',
      body: { fullName: 'Revoked User', email: revokedEmail, password: 'UserPass@123' },
    });
    await req('/api/v1/auth/verify-email', {
      method: 'POST',
      body: { email: revokedEmail, otp: revokedReg.json?.data?.devOtp },
    });
    const revokedLogin = await req('/api/v1/auth/login', {
      method: 'POST',
      body: { email: revokedEmail, password: 'UserPass@123' },
    });
    const revokedToken = revokedLogin.json?.data?.tokens?.accessToken as string;
    const revokedRefresh = revokedLogin.json?.data?.tokens?.refreshToken as string;
    assert(Boolean(revokedToken && revokedRefresh), 'Revocation-check user logged in');

    const logoutRes = await req('/api/v1/auth/logout', {
      method: 'POST',
      token: revokedToken,
      body: { refreshToken: revokedRefresh },
    });
    assert(logoutRes.status === 200, 'POST /auth/logout revokes the session');

    const guestAfterRevoke = await req(BASE, {
      method: 'POST',
      token: revokedToken,
      body: {
        serviceSlug: 'initial-callback',
        clientName: 'Revoked Booker',
        phone: '9833334444',
        consultationMode: 'call',
        preferredDate: testDate,
        preferredSlot: '05:00 PM',
      },
    });
    assert(
      guestAfterRevoke.status === 201 && guestAfterRevoke.json?.data?.appointment?.user_id === null,
      'Booking with a revoked-session token lands as guest (user_id null), not linked',
      `status=${guestAfterRevoke.status} body=${JSON.stringify(guestAfterRevoke.json)}`
    );
  } else {
    skip('DB-backed consultation lifecycle', 'set USE_REAL_DB=true to run PostgreSQL round-trip');
  }

  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped`);
  setTimeout(() => process.exit(failed > 0 ? 1 : 0), 25);
}

main().catch((err) => {
  console.error('[FAIL] test-astrology-consultations crashed —', err);
  process.exit(1);
});
