/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Astrologer Marketplace (routes, validation, auth guards)
 *
 * DB-free checks only. Set USE_REAL_DB=true for PostgreSQL round-trips
 * (profile -> slots -> booking) which are covered by the consultations test.
 */

import { app } from '../services/core-api/src/index';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} - ${detail || 'assertion failed'}`);
    failed++;
  }
}

async function req(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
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
  return { status: res.status, json };
}

const VALID_UUID = '00000000-0000-0000-0000-000000000001';

async function main() {
  const BASE = '/api/v1/astrology/astrologers';

  const badId = await req(`${BASE}/not-a-uuid`);
  assert(badId.status === 400 && badId.json?.error?.code === 'INVALID_ID', 'GET /astrologers/:id rejects malformed id');

  const badAvailId = await req(`${BASE}/not-a-uuid/availability?date=2026-12-20`);
  assert(badAvailId.status === 400 && badAvailId.json?.error?.code === 'INVALID_ID', 'availability rejects malformed id');

  const badDate = await req(`${BASE}/${VALID_UUID}/availability?date=20-12-2026`);
  assert(badDate.status === 400 && badDate.json?.error?.code === 'INVALID_DATE', 'availability rejects non-ISO date');

  const impossibleDate = await req(`${BASE}/${VALID_UUID}/availability?date=2026-02-31`);
  assert(impossibleDate.status === 400 && impossibleDate.json?.error?.code === 'INVALID_DATE', 'availability rejects impossible calendar date (2026-02-31)');

  const missingDate = await req(`${BASE}/${VALID_UUID}/availability`);
  assert(missingDate.status === 400 && missingDate.json?.error?.code === 'INVALID_DATE', 'availability requires date');

  const guards: Array<[string, string, string, unknown?]> = [
    ['GET', `${BASE}/me`, 'profile'],
    ['PUT', `${BASE}/me`, 'profile update', { displayName: 'Test Acharya' }],
    ['GET', `${BASE}/me/services`, 'service list'],
    ['POST', `${BASE}/me/services`, 'service create', { title: 'Vivah', durationMinutes: 30, feePaise: 0 }],
    ['PATCH', `${BASE}/me/services/${VALID_UUID}`, 'service update', { title: 'Vivah', durationMinutes: 30, feePaise: 0 }],
    ['DELETE', `${BASE}/me/services/${VALID_UUID}`, 'service delete'],
    ['GET', `${BASE}/me/slots`, 'slot list'],
    ['PUT', `${BASE}/me/slots`, 'slot replace', { slots: [] }],
    ['GET', `${BASE}/me/time-off`, 'time-off list'],
    ['PUT', `${BASE}/me/time-off`, 'time-off replace', { timeOff: [] }],
    ['POST', `${BASE}/reviews`, 'review submit', { appointmentId: VALID_UUID, rating: 5 }],
    ['GET', `${BASE}/me/appointments`, 'appointment list'],
    ['PATCH', `${BASE}/me/appointments/${VALID_UUID}`, 'appointment update', { status: 'CONFIRMED' }],
    ['GET', `${BASE}/admin`, 'admin list'],
    ['GET', `${BASE}/admin/reviews`, 'admin review list'],
    ['PATCH', `${BASE}/admin/reviews/${VALID_UUID}`, 'admin review update', { isPublished: false }],
    ['PATCH', `${BASE}/admin/${VALID_UUID}`, 'admin update', { kycStatus: 'VERIFIED' }],
  ];

  for (const [method, path, label, body] of guards) {
    const res = await req(path, { method, body });
    assert(res.status === 401, `${method} ${path.replace(BASE, '/astrologers')} without token -> 401 (${label})`);
  }

  const CONSULT = '/api/v1/astrology/consultations';
  const baseBooking = {
    clientName: 'Test Yajman',
    phone: '+919876543210',
    topic: 'विवाह मिलान',
    consultationMode: 'call',
    preferredDate: '2026-12-20',
    preferredSlot: '11:00',
  };

  const onlyAstrologer = await req(CONSULT, {
    method: 'POST',
    body: { ...baseBooking, astrologerId: VALID_UUID },
  });
  assert(
    onlyAstrologer.status === 400 && onlyAstrologer.json?.error?.code === 'INVALID_BOOKING_TARGET',
    'booking requires astrologerId + astrologerServiceId together'
  );

  const badTarget = await req(CONSULT, {
    method: 'POST',
    body: { ...baseBooking, astrologerId: 'abc', astrologerServiceId: VALID_UUID },
  });
  assert(
    badTarget.status === 400 && badTarget.json?.error?.code === 'INVALID_BOOKING_TARGET',
    'booking rejects malformed astrologer ids'
  );

  const legacySlot = await req(CONSULT, {
    method: 'POST',
    body: {
      ...baseBooking,
      preferredSlot: '11:00 AM',
      astrologerId: VALID_UUID,
      astrologerServiceId: VALID_UUID,
    },
  });
  assert(
    legacySlot.status === 400 && legacySlot.json?.error?.code === 'INVALID_SLOT',
    'marketplace booking requires HH:MM slot format'
  );

  const legacyBooking = await req(CONSULT, {
    method: 'POST',
    body: { ...baseBooking, preferredSlot: '11:00 AM' },
  });
  assert(
    legacyBooking.status !== 400 || legacyBooking.json?.error?.code !== 'INVALID_SLOT',
    'legacy Acharya booking still accepts the fixed AM/PM slots'
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
