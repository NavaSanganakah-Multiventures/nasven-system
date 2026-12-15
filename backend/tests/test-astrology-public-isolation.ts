/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Contract test: public namespace isolation.
 *
 * The metered product API must never be callable anonymously. Anonymous tools
 * go through /api/v1/public/astrology, which enforces 50 calculations / 24h / IP
 * and can never reach account, billing or admin routes.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-astrology-public-isolation.ts
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';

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

const DOB = {
  year: 1990,
  month: 1,
  day: 1,
  hour: 10,
  minute: 30,
  timezoneOffset: 5.5,
  latitude: 28.6139,
  longitude: 77.209,
};

const TRUSTED_PEER = { incoming: { socket: { remoteAddress: '127.0.0.1' } } };

async function post(path: string, headers: Record<string, string> = {}, peer?: typeof TRUSTED_PEER) {
  const res = await app.request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(DOB),
  }, peer);
  const json = await res.json().catch(() => null);
  return { res, json };
}

async function main() {
  // 1. Metered product is closed to anonymous callers.
  for (const path of [
    '/api/v1/astrology/astro',
    '/api/v1/astrology/panchang',
    '/api/v1/astrology/reports/deep',
  ]) {
    const { res, json } = await post(path);
    assert(res.status === 401, `${path} requires credentials`, String(res.status));
    assert(
      json?.error?.code === 'MISSING_CREDENTIALS',
      `${path} returns MISSING_CREDENTIALS`,
      JSON.stringify(json?.error)
    );
  }

  // 2. Public namespace serves the same calculation anonymously.
  const guest = await post('/api/v1/public/astrology/astro');
  assert(guest.res.status === 200, 'public astro returns 200 without auth', String(guest.res.status));
  assert(guest.json?.success === true, 'public astro returns success envelope');

  // 3. Public namespace cannot reach account or admin routes.
  const kundli = await app.request('/api/v1/public/astrology/kundli', { method: 'GET' });
  assert(kundli.status === 404, 'public namespace does not expose kundli', String(kundli.status));

  // 4. Public read-only API still works without any credential.
  const publicPanchang = await app.request('/api/v1/public/astrology/panchang?date=2026-12-05');
  assert(publicPanchang.status === 200, 'public panchang stays public', String(publicPanchang.status));

  // 5. The public limit is still 50/24h/IP.
  if (process.env.USE_REAL_DB === 'true') {
    const ip = `public-isolation-${Date.now()}`;
    await db.query('DELETE FROM astrology_calculation_history WHERE ip_address = $1', [ip]);
    for (let i = 0; i < 50; i++) {
      await db.query(
        `INSERT INTO astrology_calculation_history (endpoint, request_params, response_data, ip_address)
         VALUES ($1, $2, $3, $4)`,
        ['/api/v1/public/astrology/astro', '{}', '{}', ip]
      );
    }
    const limited = await post('/api/v1/public/astrology/astro', { 'x-forwarded-for': ip }, TRUSTED_PEER);
    assert(limited.res.status === 429, 'public limit returns 429 after 50 requests', String(limited.res.status));
    assert(
      limited.json?.error?.code === 'GUEST_LIMIT_REACHED',
      'public limit code is GUEST_LIMIT_REACHED',
      JSON.stringify(limited.json?.error)
    );
    await db.query('DELETE FROM astrology_calculation_history WHERE ip_address = $1', [ip]);
  } else {
    console.log('[SKIP] public quota 429 check needs USE_REAL_DB=true');
  }

  console.log(`\n===== RESULTS: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
  process.exit(0);
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
