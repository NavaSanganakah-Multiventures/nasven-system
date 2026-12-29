/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit & Integration Test: Astrology Saved Kundli Delete + Divisional/Tool Engines
 */

import { app } from '../services/core-api/src/index';
import { calculateAstro } from '../services/core-api/src/modules/astrology/astro.service';
import { calculateVargas } from '../services/core-api/src/modules/astrology/varga.service';
import { calculateAshtakvarga } from '../services/core-api/src/modules/astrology/ashtakvarga.service';
import { calculateBhavachalit } from '../services/core-api/src/modules/astrology/bhavachalit.service';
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

  // Synthetic local fixture: Moon crosses the sidereal sign boundary between
  // geocentric and topocentric coordinates, so a silently ignored frame fails.
  const contextBirth = { year: 2000, month: 1, day: 12, hour: 12, minute: 0, timezoneOffset: 5.5, latitude: 28.6139, longitude: 77.209 };
  const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
  const geo = { ...contextBirth, ayanamsa: 'LAHIRI', observerType: 'geocentric' };
  const topo = { ...contextBirth, ayanamsa: 'LAHIRI', observerType: 'topocentric' };
  const geoMoon = calculateVargas(geo).D1.planets.Moon.rashiNum;
  const topoMoon = calculateVargas(topo).D1.planets.Moon.rashiNum;
  assert(geoMoon === 11 && topoMoon === 12, 'Context fixture crosses the Moon sign boundary in the existing Varga engine');
  const avGeo = calculateAshtakvarga(geo);
  const avTopo = calculateAshtakvarga(topo);
  const raman = { ...geo, ayanamsa: 'RAMAN' };
  const avRaman = calculateAshtakvarga(raman);
  assert(same(calculateAshtakvarga(contextBirth), avGeo), 'Ashtakvarga omitted selectors preserve Lahiri/geocentric default');
  assert(!same(avGeo, avTopo) && !same(avGeo, avRaman), 'Ashtakvarga uses requested frame and ayanamsha for planetary signs');
  assert(same(calculateAshtakvarga({ ...geo, calculationMode: 'TOPOCENTRIC' }), avTopo), 'Ashtakvarga calculationMode takes precedence over observerType');
  assert(same(calculateAshtakvarga({ ...contextBirth, ayanamsa: 'unknown', observerType: 'unknown' }), avGeo), 'Ashtakvarga follows shared unknown-string normalization');
  for (const result of [avGeo, avTopo, avRaman]) {
    assert(Object.values(result.sarvashtakvarga).reduce((sum, value) => sum + value.points, 0) === 337,
      'Context selection preserves traditional Sarvashtakavarga total (337)');
  }

  const bhavaGeo = calculateBhavachalit(raman);
  const bhavaTopo = calculateBhavachalit({ ...raman, observerType: 'topocentric' });
  assert(same(calculateBhavachalit(contextBirth), calculateBhavachalit(topo)), 'Bhav Chalit omitted selectors preserve Lahiri/topocentric default');
  assert(same(calculateBhavachalit({ ...raman, calculationMode: 'TOPocentric' }), bhavaTopo), 'Bhav Chalit calculationMode takes precedence');
  assert(same(calculateBhavachalit({ ...contextBirth, ayanamsa: 'unknown', observerType: 'unknown' }), calculateBhavachalit(geo)), 'Bhav Chalit follows shared unknown-string normalization');
  for (const frame of ['geocentric', 'topocentric'] as const) {
    const input = { ...raman, observerType: frame };
    const astro = calculateAstro(input);
    const bhavas = calculateBhavachalit(input);
    const moon = bhavas.flatMap(house => house.planets).find(planet => planet.name === 'चंद्र');
    assert(bhavas.length === 12 && bhavas.flatMap(house => house.planets).length === 9 &&
      Math.abs(bhavas[0].cusp - astro.planets.lagna.nirayana) < 0.011 &&
      moon !== undefined && Math.abs(moon.degree - astro.planets.moon.nirayana) < 0.011,
      `Bhav Chalit uses matching Raman lagna and Moon longitude for ${frame} (existing 2-decimal output)`);
  }
  assert(!same(bhavaGeo, bhavaTopo), 'Bhav Chalit honors frame rather than the previously fixed topocentric basis');

  // The web submits the same full birth/context object through these public
  // calculation routes; assert the actual controller response, not just types.
  for (const [endpoint, expected, omitted] of [
    ['ashtakvarga', calculateAshtakvarga({ ...raman, calculationMode: 'topocentric' }), avGeo],
    ['bhavachalit', bhavaTopo, calculateBhavachalit(topo)],
  ] as const) {
    const path = `/api/v1/public/astrology/${endpoint}`;
    const response = await req(path, { method: 'POST', body: { ...raman, calculationMode: 'topocentric' } });
    assert(response.status === 200 && response.json?.success === true && same(response.json.data, expected),
      `${endpoint} public API preserves selected context and existing response shape`);
    const nullSelectors = await req(path, { method: 'POST', body: { ...contextBirth, ayanamsa: null, calculationMode: null, observerType: null } });
    assert(nullSelectors.status === 200 && same(nullSelectors.json?.data, omitted), `${endpoint} null selectors keep defaults`);
    for (const [field, value] of [['ayanamsa', {}], ['observerType', false], ['calculationMode', 123]] as const) {
      const rejected = await req(path, { method: 'POST', body: { ...geo, [field]: value } });
      assert(rejected.status === 400 && rejected.json?.error?.code === 'INVALID_INPUT',
        `${endpoint} rejects malformed ${field} before calculation`);
    }
  }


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
