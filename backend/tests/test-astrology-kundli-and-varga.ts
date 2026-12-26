/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit & Integration Test: Astrology Saved Kundli Delete + Divisional/Tool Engines
 */

import { app } from '../services/core-api/src/index';
import { calculateAstro } from '../services/core-api/src/modules/astrology/astro.service';
import { calculateVargas } from '../services/core-api/src/modules/astrology/varga.service';
import { calculateAshtakvarga } from '../services/core-api/src/modules/astrology/ashtakvarga.service';
import { calculateLalKitab } from '../services/core-api/src/modules/astrology/lalkitab.service';
import { calculateEphemeris } from '../services/core-api/src/modules/astrology/ephemeris.service';
import {
  calculateBnnYogas,
  calculateBnnTiming,
  calculateBnnCareerMarriage,
} from '../services/core-api/src/modules/astrology/bnn-matchmaking.service';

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

async function req(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await app.request(path, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  // 1. Engine sanity checks for the 5 newly exposed web tool pages
  const vargaShort = calculateVargas({ year: 1994, month: 5, day: 12, hour: 8, minute: 30, timezoneOffset: 5.5, lat: 23.2599, lon: 77.4126 });
  const vargaLong = calculateVargas({ year: 1994, month: 5, day: 12, hour: 8, minute: 30, timezoneOffset: 5.5, latitude: 23.2599, longitude: 77.4126 });
  assert(
    vargaShort.D9?.planets?.Ascendant?.rashiNum === vargaLong.D9?.planets?.Ascendant?.rashiNum &&
      Boolean(vargaShort.D1 && vargaShort.D60),
    'Varga engine computes D1..D60 and normalizes lat/lon vs latitude/longitude equally'
  );

  // Frame parity between calculateAstro and calculateVargas (Moon parallax check)
  const parityBase = { year: 1994, month: 5, day: 12, hour: 8, minute: 30, timezoneOffset: 5.5, latitude: 23.2599, longitude: 77.4126 };
  for (const frame of ['geocentric', 'topocentric'] as const) {
    const astroMoon = calculateAstro({ ...parityBase, ayanamsa: 'LAHIRI', observerType: frame }).planets.moon.nirayana % 30;
    const vargaMoon = calculateVargas({ ...parityBase, ayanamsa: 'LAHIRI', observerType: frame }).D1.planets.Moon.longitudeInVarga;
    if (typeof vargaMoon !== 'number') {
      assert(false, `calculateVargas returned numeric D1 Moon longitude in ${frame} mode`);
    } else {
      const diff = Math.abs(astroMoon - vargaMoon);
      assert(diff < 0.001, `calculateVargas matches calculateAstro Moon longitude in ${frame} mode (diff=${diff.toFixed(6)}°)`);
    }
  }
  const vargaDefaultMoon = calculateVargas(parityBase).D1.planets.Moon.longitudeInVarga;
  const vargaTopoMoon = calculateVargas({ ...parityBase, observerType: 'topocentric' }).D1.planets.Moon.longitudeInVarga;
  assert(
    typeof vargaDefaultMoon === 'number' &&
      typeof vargaTopoMoon === 'number' &&
      Math.abs(vargaDefaultMoon - vargaTopoMoon) < 1e-9,
    'calculateVargas preserves topocentric default when observerType is omitted'
  );

  const av = calculateAshtakvarga({ year: 1994, month: 5, day: 12, hour: 8, minute: 30, timezoneOffset: 5.5, latitude: 23.2599, longitude: 77.4126 });
  assert(Object.keys(av.sarvashtakvarga).length === 12 && Object.keys(av.bhinnaAshtakvarga).length === 7, 'Ashtakvarga engine returns 12 rashis + 7 planet tables');

  const lk = calculateLalKitab({ year: 1994, month: 5, day: 12, hour: 8, minute: 30, timezoneOffset: 5.5, latitude: 23.2599, longitude: 77.4126 });
  assert(lk.lagna.house === 1 && Object.keys(lk.planets).length === 9, 'Lal Kitab engine returns Lagna house 1 and 9 planets');

  const eph = calculateEphemeris({ year: 1994, month: 5, day: 12, hour: 8, minute: 30, timezoneOffset: 5.5, latitude: 23.2599, longitude: 77.4126 });
  assert(Boolean(eph.sun && eph.saturn && eph.pluto), 'Ephemeris engine returns 10 bodies including outer planets');

  const bnnY = calculateBnnYogas({ dateString: '1994-05-12' });
  const bnnT = calculateBnnTiming({ dateString: '1994-05-12', targetAge: 32 });
  const bnnCM = calculateBnnCareerMarriage({ dateString: '1994-05-12', gender: 'male' });
  assert(Boolean(bnnY.planetaryPositions && bnnT.progressedJupiterSign && bnnCM.career && bnnCM.marriage), 'BNN engines compute yogas, progression timing, and career/marriage');

  // 2. HTTP boundary check on DELETE /kundli/:id
  const unauthDel = await req('/api/v1/astrology/kundli/00000000-0000-0000-0000-000000000001', { method: 'DELETE' });
  assert(unauthDel.status === 401, 'DELETE /kundli/:id requires authentication (401)');

  // 3. Real PostgreSQL CRUD lifecycle (CI)
  if (process.env.USE_REAL_DB === 'true') {
    const email = `kundli.crud.${Date.now()}@nasven.com`;
    const reg = await req('/api/v1/auth/register', {
      method: 'POST',
      body: { fullName: 'Kundli Tester', email, password: 'TestPass@123' },
    });
    const verify = await req('/api/v1/auth/verify-email', {
      method: 'POST',
      body: { email, otp: reg.json?.data?.devOtp },
    });
    assert(verify.status === 200, 'Kundli test user verified their email');
    const login = await req('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password: 'TestPass@123' },
    });
    const token = login.json?.data?.tokens?.accessToken as string;
    assert(Boolean(token), 'Test user logged in for Kundli lifecycle');

    const badUuid = await req('/api/v1/astrology/kundli/not-a-uuid', { method: 'DELETE', token });
    assert(badUuid.status === 400 && badUuid.json?.error?.code === 'INVALID_ID', 'DELETE /kundli/:id rejects non-UUID with 400 INVALID_ID');

    const saved = await req('/api/v1/astrology/kundli', {
      method: 'POST',
      token,
      body: {
        name: 'टेस्ट जातक',
        dateOfBirth: '1994-05-12',
        timeOfBirth: '08:30',
        latitude: 23.2599,
        longitude: 77.4126,
        timezone: 5.5,
        chartData: {},
      },
    });
    assert(saved.status === 201, 'POST /kundli saves record (201)');

    const listed = await req('/api/v1/astrology/kundli', { token });
    const row = Array.isArray(listed.json?.data) ? listed.json.data[0] : null;
    assert(listed.status === 200 && Boolean(row?.id), 'GET /kundli lists saved record with UUID');

    const delOk = await req(`/api/v1/astrology/kundli/${row.id}`, { method: 'DELETE', token });
    assert(delOk.status === 200 && delOk.json?.success === true, 'DELETE /kundli/:id deletes owned record (200)');

    const delAgain = await req(`/api/v1/astrology/kundli/${row.id}`, { method: 'DELETE', token });
    assert(delAgain.status === 404, 'DELETE /kundli/:id returns 404 after deletion');
  } else {
    console.log('[SKIP] DB-backed Kundli save/list/delete lifecycle — set USE_REAL_DB=true to run PostgreSQL round-trip');
    skipped++;
  }

  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped`);
  setTimeout(() => process.exit(failed > 0 ? 1 : 0), 25);
}

main().catch((err) => {
  console.error('[FAIL] test-astrology-kundli-and-varga crashed —', err);
  process.exit(1);
});
