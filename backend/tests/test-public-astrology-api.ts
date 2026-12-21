/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Contract test: public, cached astrology endpoints.
 *
 * The website's homepage and /tools/panchang now read these routes for
 * logged-out visitors and crawlers. This suite pins the contract:
 *
 *   1. No auth header is required.
 *   2. Invalid input is rejected before any calculation.
 *   3. Responses carry CDN cache headers and a strong ETag.
 *   4. A matching If-None-Match returns 304 with no body.
 *   5. Panchang and muhurat payloads contain the fields the UI renders.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-public-astrology-api.ts
 */

import { app } from '../services/core-api/src/index';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} — ${detail || 'assertion failed'}`);
    failed++;
  }
}

async function get(path: string, headers: Record<string, string> = {}) {
  const res = await app.request(path, { method: 'GET', headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { res, text, json };
}

async function main() {
  const base = '/api/v1/public/astrology';

  // 1. Panchang is reachable without any credential.
  const panchang = await get(`${base}/panchang?date=2026-12-05`);
  assert(panchang.res.status === 200, 'panchang returns HTTP 200 without auth', String(panchang.res.status));
  assert(panchang.json?.success === true, 'panchang success envelope');
  assert(typeof panchang.json?.data?.tithi?.name === 'string' && panchang.json.data.tithi.name.length > 0, 'panchang tithi name present');
  assert(typeof panchang.json?.data?.nakshatra?.name === 'string', 'panchang nakshatra name present');
  assert(typeof panchang.json?.data?.yoga?.name === 'string', 'panchang yoga present');
  assert(typeof panchang.json?.data?.karana?.name === 'string', 'panchang karana present');
  assert(typeof panchang.json?.data?.vaar?.name === 'string', 'panchang vaar present');
  assert(panchang.json?.data?.dailyTiming?.sunrise !== undefined, 'panchang sunrise key present');
  assert(panchang.json?.data?.date === '2026-12-05', 'panchang echoes requested date');

  // 2. Cache contract.
  const cacheControl = panchang.res.headers.get('cache-control') || '';
  assert(cacheControl.includes('s-maxage='), 'panchang has s-maxage cache header', cacheControl);
  const etag = panchang.res.headers.get('etag');
  assert(Boolean(etag && etag.startsWith('"')), 'panchang has a strong ETag', String(etag));

  const revalidated = await get(`${base}/panchang?date=2026-12-05`, { 'If-None-Match': String(etag) });
  assert(revalidated.res.status === 304, 'matching If-None-Match returns 304', String(revalidated.res.status));
  assert(revalidated.text === '', '304 response has no body');

  // 3. Default date (today IST) works.
  const today = await get(`${base}/panchang`);
  assert(today.res.status === 200, 'panchang defaults to today');
  assert(typeof today.json?.data?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today.json.data.date), 'default date is YYYY-MM-DD');

  // 4. Validation.
  const badDate = await get(`${base}/panchang?date=2026-13-40`);
  assert(badDate.res.status === 400, 'invalid date returns 400', String(badDate.res.status));
  assert(badDate.json?.error?.code === 'INVALID_QUERY', 'invalid date error code');

  const badLat = await get(`${base}/panchang?lat=999`);
  assert(badLat.res.status === 400, 'invalid latitude returns 400', String(badLat.res.status));

  const badLon = await get(`${base}/panchang?lon=999`);
  assert(badLon.res.status === 400, 'invalid longitude returns 400', String(badLon.res.status));

  const badTz = await get(`${base}/panchang?tz=99`);
  assert(badTz.res.status === 400, 'invalid timezone returns 400', String(badTz.res.status));

  // 4b. POST calculation range validation: invalid coordinates and absurd
  // years must be rejected with 400 before the engine runs. Regression:
  // latitude 999 used to reach the service and crash with 500
  // GOCHAR_CALCULATION_FAILED, and year 99999 burned ~27s CPU per
  // unauthenticated request (normal years take ~8ms).
  const postJson = async (path: string, body: Record<string, unknown>) => {
    const res = await app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { res, json };
  };

  const goodBirth = {
    year: 1990, month: 1, day: 1, hour: 10, minute: 30,
    timezoneOffset: 5.5, latitude: 28.6139, longitude: 77.209, ayanamsa: 'LAHIRI',
  };

  const gocharOk = await postJson(`${base}/gochar`, goodBirth);
  assert(gocharOk.res.status === 200, 'gochar valid input still returns 200', String(gocharOk.res.status));

  const badLatPost = await postJson(`${base}/gochar`, { ...goodBirth, latitude: 999 });
  assert(badLatPost.res.status === 400, 'gochar latitude 999 returns 400 (was 500)', String(badLatPost.res.status));
  assert(badLatPost.json?.error?.code === 'INVALID_INPUT', 'gochar bad latitude error code', String(badLatPost.json?.error?.code));

  const badLonPost = await postJson(`${base}/gochar`, { ...goodBirth, longitude: -500 });
  assert(badLonPost.res.status === 400, 'gochar longitude -500 returns 400', String(badLonPost.res.status));

  const hugeYear = await postJson(`${base}/gochar`, { ...goodBirth, year: 99999 });
  assert(hugeYear.res.status === 400, 'gochar year 99999 returns 400 (CPU guard)', String(hugeYear.res.status));

  const month13 = await postJson(`${base}/gochar`, { ...goodBirth, month: 13 });
  assert(month13.res.status === 400, 'gochar month 13 returns 400', String(month13.res.status));

  const day32 = await postJson(`${base}/gochar`, { ...goodBirth, day: 32 });
  assert(day32.res.status === 400, 'gochar day 32 returns 400', String(day32.res.status));

  // 5. Muhurat.
  const muhurat = await get(`${base}/muhurat/today?date=2026-12-05`);
  assert(muhurat.res.status === 200, 'muhurat returns HTTP 200 without auth');
  assert(muhurat.json?.success === true, 'muhurat success envelope');
  assert(typeof muhurat.json?.data?.timings?.rahuKaal?.start === 'string', 'muhurat rahu kaal present');
  assert(typeof muhurat.json?.data?.timings?.abhijitMuhurta?.start === 'string', 'muhurat abhijit present');
  assert(typeof muhurat.json?.data?.timings?.brahmaMuhurta?.start === 'string', 'muhurat brahma muhurat present');
  assert(Array.isArray(muhurat.json?.data?.dayChoghadiya), 'muhurat day choghadiya array');

  // 6. Deterministic ETag for identical input.
  const again = await get(`${base}/panchang?date=2026-12-05`);
  assert(again.res.headers.get('etag') === etag, 'same input yields same ETag');

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
