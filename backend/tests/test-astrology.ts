/**
 * Integration Test: Astrology NASA module endpoint audit (/api/v1/astrology/*)
 * Runs against a live Core API (127.0.0.1:3000) with a real database.
 * Verifies auth flows, quota enforcement surface, and calculation shapes.
 */
export {};

const BASE = 'http://127.0.0.1:3000/api/v1/astrology';
const CORE = 'http://127.0.0.1:3000/api/v1';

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
  options: { method?: string; token?: string; apiKey?: string; body?: any } = {}
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.apiKey) headers['x-api-key'] = options.apiKey;
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers,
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

const DOB = { year: 1990, month: 1, day: 1, hour: 10, minute: 30, timezoneOffset: 5.5, latitude: 28.6139, longitude: 77.209 };

async function runAstrologySuite() {
  console.log('\n=========== ASTROLOGY NASA ENDPOINT SUITE ===========\n');
  const stamp = Date.now();
  const email = `astro.audit.${stamp}@nasven.com`;
  const pass = 'AstroPass@12345';

  // 1. Public plans
  const plans = await req('/plans');
  assert(plans.status === 200 && plans.json.success && Array.isArray(plans.json.data.plans), 'GET /plans → 200 with plans');

  // 2. Register + verify + login through the one central auth gateway
  const regRes = await fetch(`${CORE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'ऑडिट जातक', email, password: pass }),
  });
  const reg = { status: regRes.status, json: await regRes.json().catch(() => null) };
  assert(
    reg.status === 201 && reg.json?.data?.requiresEmailVerification === true,
    'POST /api/v1/auth/register → 201 requiring email verification'
  );

  const verifyRes = await fetch(`${CORE}/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: reg.json?.data?.devOtp }),
  });
  assert(verifyRes.status === 200, 'POST /api/v1/auth/verify-email → 200');

  const loginRes = await fetch(`${CORE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: pass }),
  });
  const login = { status: loginRes.status, json: await loginRes.json().catch(() => null) };
  const token = login.json?.data?.tokens?.accessToken;
  assert(login.status === 200 && Boolean(token), 'POST /api/v1/auth/login → 200 with token');

  // 3. Astrology extension profile (Bearer). Keys are hashes at rest now:
  // profile never returns the plaintext — regenerate reveals a fresh one once.
  const me = await req('/profile', { token });
  assert(me.status === 200 && me.json.success && me.json.data.user.plan === 'free', 'GET /astrology/profile → 200 free plan');
  assert(
    me.json?.data?.user?.api_key === null &&
      typeof me.json?.data?.user?.api_key_last4 === 'string' &&
      me.json.data.user.api_key_last4.length === 4,
    'GET /astrology/profile masks the API key (hash at rest, last4 only)'
  );

  // Regenerate is step-up gated: re-authenticate, and prove the stale
  // session alone is refused.
  const regenBlocked = await req('/profile/api-key/regenerate', { method: 'POST', token });
  assert(
    regenBlocked.status === 401 && regenBlocked.json?.error?.code === 'REAUTH_REQUIRED',
    'POST /profile/api-key/regenerate without step-up → 401 REAUTH_REQUIRED'
  );
  const reauthRes = await fetch(`${CORE}/auth/security/reauthenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ password: pass }),
  });
  assert(reauthRes.status === 200, 'POST /auth/security/reauthenticate → 200 (astrology)');

  const regen = await req('/profile/api-key/regenerate', { method: 'POST', token });
  let apiKey = regen.json?.data?.apiKey;
  assert(
    regen.status === 200 && typeof apiKey === 'string' && apiKey.startsWith('ak_'),
    'POST /profile/api-key/regenerate → 200 reveals the new key once'
  );

  const meAfterRegen = await req('/profile', { token });
  assert(
    meAfterRegen.json?.data?.user?.api_key === null &&
      meAfterRegen.json?.data?.user?.api_key_last4 === apiKey.slice(-4),
    'Profile after regenerate still masks the key (last4 matches)'
  );

  // 4. Calculation without credentials → 401
  const noAuth = await req('/astro', { method: 'POST', body: DOB });
  assert(noAuth.status === 401, 'POST /astro without credentials → 401');

  // 5. Astro via API key
  const astro = await req('/astro', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(
    astro.status === 200 && astro.json.success &&
      astro.json.data.planets && astro.json.data.planets.sun && astro.json.data.planets.sun.rashi >= 1 &&
      astro.json.data.planets.lagna && astro.json.data.ayanamsa.name === 'Lahiri',
    'POST /astro with x-api-key → 200 full positions'
  );

  // 5b. Rotating the key kills the previous one immediately.
  const regen2 = await req('/profile/api-key/regenerate', { method: 'POST', token });
  const apiKey2 = regen2.json?.data?.apiKey;
  const oldKeyRes = await req('/astro', { method: 'POST', apiKey, body: DOB });
  assert(
    oldKeyRes.status === 401 && oldKeyRes.json?.error?.code === 'INVALID_API_KEY',
    'Previous API key stops working after regenerate'
  );
  assert(typeof apiKey2 === 'string' && apiKey2 !== apiKey, 'Second regenerate mints a different key');
  apiKey = apiKey2;

  // 6. Dasha systems
  const dasha = await req('/dasha', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(dasha.status === 200 && Array.isArray(dasha.json.data.dashas), 'POST /dasha → 200 with dasha tree');

  const ashtottari = await req('/dasha/ashtottari', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(ashtottari.status === 200 && Array.isArray(ashtottari.json.data.dashas), 'POST /dasha/ashtottari → 200');

  const yogini = await req('/dasha/yogini', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(yogini.status === 200 && Array.isArray(yogini.json.data.dashas), 'POST /dasha/yogini → 200');

  // 7. Panchang / Ephemeris / Shadbala / Bhavachalit
  const panchang = await req('/panchang', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(panchang.status === 200 && panchang.json.data.tithi && panchang.json.data.nakshatra, 'POST /panchang → 200 tithi+nakshatra');

  const ephemeris = await req('/ephemeris', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(ephemeris.status === 200 && ephemeris.json.data.sun && typeof ephemeris.json.data.sun.distanceAU === 'number', 'POST /ephemeris → 200');

  const shadbala = await req('/shadbala', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(shadbala.status === 200 && shadbala.json.data.sun && typeof shadbala.json.data.sun.total_rupas === 'number', 'POST /shadbala → 200');

  const bhavachalit = await req('/bhavachalit', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(bhavachalit.status === 200 && Array.isArray(bhavachalit.json.data) && bhavachalit.json.data.length === 12, 'POST /bhavachalit → 200 12 houses');

  // 8. Gochar / Ashtakvarga / Varga
  const gochar = await req('/gochar', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(gochar.status === 200 && gochar.json.data.gochar.sun && gochar.json.data.natalMoonRashi >= 1, 'POST /gochar → 200');

  const ashtakvarga = await req('/ashtakvarga', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(ashtakvarga.status === 200 && ashtakvarga.json.data.sarvashtakvarga, 'POST /ashtakvarga → 200');

  const varga = await req('/varga', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(varga.status === 200 && varga.json.data.D9 && varga.json.data.D9.planets.Ascendant.rashiNum >= 1, 'POST /varga → 200 D9');

  // 9. Sankranti (Sun ingress into Makar = Capricorn index 9)
  const sankranti = await req('/sankranti', { method: 'POST', apiKey: apiKey, body: { year: 2025, rashiIndex: 9 } });
  assert(sankranti.status === 200 && sankranti.json.data.rashiName && sankranti.json.data.timestampUTC, 'POST /sankranti → 200');

  // 10. Transit searches
  const transitRashi = await req('/transit/rashi', {
    method: 'POST', apiKey: apiKey,
    body: { planet: 'moon', rashiIndex: 0, startYear: 2025 },
  });
  assert(transitRashi.status === 200 && transitRashi.json.data.timestampUTC, 'POST /transit/rashi → 200');

  const transitNak = await req('/transit/nakshatra', {
    method: 'POST', apiKey: apiKey,
    body: { planet: 'moon', nakshatraIndex: 0, startYear: 2025 },
  });
  assert(transitNak.status === 200 && transitNak.json.data.timestampUTC, 'POST /transit/nakshatra → 200');

  // 11. Lal Kitab / Mandochch / Numerology
  const lalkitab = await req('/lalkitab', { method: 'POST', apiKey: apiKey, body: DOB });
  assert(lalkitab.status === 200 && lalkitab.json.data.planets.sun.house >= 1, 'POST /lalkitab → 200');

  const mandochch = await req('/mandochch', { method: 'POST', apiKey: apiKey, body: { dateString: '2025-01-01' } });
  assert(mandochch.status === 200 && mandochch.json.data.sun.astronomicalState, 'POST /mandochch → 200');

  const numerology = await req('/numerology', { method: 'POST', apiKey: apiKey, body: { year: 1990, month: 1, day: 1, name: 'Ramesh' } });
  assert(numerology.status === 200 && numerology.json.data.radicalNumber === 1, 'POST /numerology → 200 moolank 1');

  // 12. Chart SVG (explicit dimensions + inline attributes for web <img> & flutter_svg)
  for (const style of ['north', 'south'] as const) {
    const svg = await fetch(`${BASE}/chart/svg`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify({ ...DOB, style }),
    });
    const svgText = await svg.text();
    const contentType = svg.headers.get('content-type') || '';
    assert(
      svg.status === 200 &&
        contentType.includes('image/svg+xml') &&
        contentType.toLowerCase().includes('charset=utf-8') &&
        svgText.startsWith('<svg') &&
        svgText.includes('width="600"') &&
        svgText.includes('height="600"') &&
        !svgText.includes('<style>') &&
        !svgText.includes('opacity="0.6"') &&
        svgText.includes('fill="#fffbeb"') &&
        svgText.includes('stroke="#d97706"'),
      `POST /chart/svg (${style}) → 200 portable UTF-8 SVG`
    );
  }

  // 13. Matchmaking (Ashtakoot)
  const boyProfile = { dateIST: '01/01/1990, 10:30:00 AM', lat: 28.6139, lon: 77.209 };
  const girlProfile = { dateIST: '15/03/1993, 02:15:00 PM', lat: 22.7196, lon: 75.8577 };
  const ashtakoot = await req('/matchmaking/ashtakoot', {
    method: 'POST', apiKey: apiKey, body: { boyProfile, girlProfile },
  });
  assert(
    ashtakoot.status === 200 && typeof ashtakoot.json.data.totalScore === 'number' &&
      ashtakoot.json.data.totalScore >= 0 && ashtakoot.json.data.totalScore <= 36,
    'POST /matchmaking/ashtakoot → 200 score 0-36'
  );

  // 14. Synastry
  const synastry = await req('/matchmaking/synastry', {
    method: 'POST', apiKey: apiKey, body: { boyProfile, girlProfile },
  });
  assert(synastry.status === 200 && typeof synastry.json.data.percentageScore === 'number', 'POST /matchmaking/synastry → 200');

  // 15. Muhurat (small window)
  const muhurat = await req('/muhurat/vivah', {
    method: 'POST', apiKey: apiKey,
    body: {
      boyDetails: { rashiNum: 2 },
      girlDetails: { rashiNum: 7 },
      startDate: '2026-11-15T00:00:00Z',
      endDate: '2026-11-18T00:00:00Z',
      latitude: 28.6139,
      longitude: 77.209,
    },
  });
  assert(muhurat.status === 200 && Array.isArray(muhurat.json.data) && muhurat.json.data.length > 0, 'POST /muhurat/vivah → 200 days');

  // 16. Weather / Sapt Nadi
  const rain = await req('/weather/rain', {
    method: 'POST', apiKey: apiKey,
    body: { dateIST: '25/06/2026, 12:00:00 PM', lat: 28.6139, lon: 77.209 },
  });
  assert(rain.status === 200 && typeof rain.json.data.rainProbabilityPercentage === 'number', 'POST /weather/rain → 200');

  const saptnadi = await req('/weather/saptnadi', {
    method: 'POST', apiKey: apiKey,
    body: { dateIST: '25/06/2026, 12:00:00 PM' },
  });
  assert(saptnadi.status === 200 && saptnadi.json.data.planets.length === 9, 'POST /weather/saptnadi → 200 nine grahas');

  // 17. BNN endpoints
  const bnnYogas = await req('/bnn/yogas', { method: 'POST', apiKey: apiKey, body: { dateString: '1990-01-01' } });
  assert(bnnYogas.status === 200 && Array.isArray(bnnYogas.json.data.bhriguYogas), 'POST /bnn/yogas → 200');

  const bnnTiming = await req('/bnn/timing', { method: 'POST', apiKey: apiKey, body: { dateString: '1990-01-01', targetAge: 35 } });
  assert(bnnTiming.status === 200 && bnnTiming.json.data.progressedJupiterSign, 'POST /bnn/timing → 200');

  const bnnCareer = await req('/bnn/career-marriage', {
    method: 'POST', apiKey: apiKey, body: { dateString: '1990-01-01', gender: 'male' },
  });
  assert(bnnCareer.status === 200 && bnnCareer.json.data.career.prediction, 'POST /bnn/career-marriage → 200');

  // 18. Reverse (rashi search, small window)
  const reverse = await req('/reverse', {
    method: 'POST', apiKey: apiKey,
    body: { targetRashis: { sun: 10 }, startYear: 2025, endYear: 2025 },
  });
  assert(
    reverse.status === 200 && reverse.json.success && reverse.json.data.totalFound > 0,
    'POST /reverse → 200 with matches'
  );

  // 19. Kundli save/list (Bearer)
  const saveKundli = await req('/kundli', {
    method: 'POST', token,
    body: {
      name: 'Test Kundli', dateOfBirth: '1990-01-01', timeOfBirth: '10:30',
      latitude: 28.6139, longitude: 77.209, timezone: 5.5, chartData: { lagna: 2 },
    },
  });
  assert(saveKundli.status === 201 && saveKundli.json.success, 'POST /kundli → 201 saved');

  const listKundli = await req('/kundli', { token });
  assert(listKundli.status === 200 && Array.isArray(listKundli.json.data) && listKundli.json.data.length >= 1, 'GET /kundli → 200 list');

  console.log(`\n=========== RESULT: ${passed} passed, ${failed} failed ===========\n`);
  if (failed > 0) process.exit(1);
}

runAstrologySuite().catch((err) => {
  console.error('[ASTROLOGY-NASA TEST] Fatal:', err);
  process.exit(1);
});