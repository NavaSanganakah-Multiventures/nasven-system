/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Astrology Ayanamsha, Geocentric/Topocentric & PDF Pipeline Suite
 * Verifies that:
 * 1. Ayanamsa system selection (Lahiri, Raman, KP, Yukteshwar, Sayana) computes accurate sidereal offsets.
 * 2. Geocentric (Earth-center) vs Topocentric (surface parallax) calculations operate accurately.
 * 3. POST /api/v1/public/astrology/astro returns customized ayanamsa and coordinate frame metadata.
 * 4. POST /api/v1/public/astrology/reports/deep dispatches PDF generation to heavy worker (HTTP 202).
 * 5. Worker callback registers generated PDF in media_files and streams via public storage proxy.
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { env } from '../services/core-api/src/core/config/env';
import {
  getAyanamsaFromTime,
  getAyanamsaInfo,
  getBodyEcliptic,
} from '../services/core-api/src/modules/astrology/engine/ayanamsa-logic';
import * as Astronomy from 'astronomy-engine';
import fs from 'node:fs';
import path from 'node:path';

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

async function run() {
  console.log('\n===== RUNNING ASTROLOGY AYANAMSA, GEOCENTRIC/TOPOCENTRIC & PDF TEST SUITE =====\n');
  const stamp = Date.now();
  const testDate = new Date(Date.UTC(2026, 4, 15, 12, 0, 0));
  const time = new Astronomy.AstroTime(testDate);
  const observer = new Astronomy.Observer(28.6139, 77.209, 0);

  // ---------------------------------------------------------------------------
  // Part 1: Ayanamsha Systems Mathematics Unit Tests
  // ---------------------------------------------------------------------------
  console.log('--- 1. Testing Ayanamsha Systems Logic ---');
  const lahiriVal = getAyanamsaFromTime(time, 'LAHIRI');
  const ramanVal = getAyanamsaFromTime(time, 'RAMAN');
  const kpVal = getAyanamsaFromTime(time, 'KP');
  const yukteshwarVal = getAyanamsaFromTime(time, 'YUKTESHWAR');
  const sayanaVal = getAyanamsaFromTime(time, 'SAYANA');

  assert(lahiriVal > 24.1 && lahiriVal < 24.4, `Lahiri value in 2026 (~24.22°): ${lahiriVal.toFixed(3)}°`);
  assert(ramanVal > 22.7 && ramanVal < 23.0, `Raman value in 2026 (~22.77°): ${ramanVal.toFixed(3)}°`);
  assert(kpVal > 24.0 && kpVal < 24.3, `KP value in 2026 (~24.14°): ${kpVal.toFixed(3)}°`);
  assert(yukteshwarVal > 21.3 && yukteshwarVal < 21.6, `Yukteshwar value in 2026 (~21.45°): ${yukteshwarVal.toFixed(3)}°`);
  assert(sayanaVal === 0.0, 'Sayana (Tropical) ayanamsa is strictly 0.0°');

  const ramanInfo = getAyanamsaInfo(time, 'RAMAN');
  assert(ramanInfo.name === 'B.V. Raman' && ramanInfo.system === 'RAMAN', 'Raman display metadata correct');

  // ---------------------------------------------------------------------------
  // Part 2: Geocentric vs Topocentric Coordinate Verification
  // ---------------------------------------------------------------------------
  console.log('\n--- 2. Testing Geocentric vs Topocentric Coordinate Frames ---');
  const moonGeo = getBodyEcliptic(Astronomy.Body.Moon, time, observer, 'geocentric');
  const moonTopo = getBodyEcliptic(Astronomy.Body.Moon, time, observer, 'topocentric');
  const lunarParallax = Math.abs(moonTopo.elon - moonGeo.elon);

  assert(lunarParallax > 0.4 && lunarParallax < 1.4, `Lunar parallax detected between geo & topo: ${lunarParallax.toFixed(3)}°`);

  const sunGeo = getBodyEcliptic(Astronomy.Body.Sun, time, observer, 'geocentric');
  const sunTopo = getBodyEcliptic(Astronomy.Body.Sun, time, observer, 'topocentric');
  const solarParallax = Math.abs(sunTopo.elon - sunGeo.elon);
  assert(solarParallax < 0.005, `Solar parallax is astronomically negligible: ${solarParallax.toFixed(5)}°`);

  // ---------------------------------------------------------------------------
  // Part 3: API Planetary Calculations with Ayanamsa & Coordinate Parameters
  // ---------------------------------------------------------------------------
  console.log('\n--- 3. Testing POST /api/v1/public/astrology/astro with Parameters ---');

  // Test 3.1: Default call (Lahiri + Geocentric)
  const defaultRes = await app.request('/api/v1/public/astrology/astro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      year: 2026,
      month: 5,
      day: 15,
      hour: 12,
      minute: 0,
      latitude: 28.6139,
      longitude: 77.209,
    }),
  });
  const defaultJson = await defaultRes.json();
  assert(defaultRes.status === 200, 'Default astro calculation returned 200 OK');
  assert(
    defaultJson.data?.ayanamsa?.name?.includes('Lahiri') &&
      defaultJson.data?.calculationMode === 'geocentric',
    'Default uses Lahiri and Geocentric mode'
  );
  // The PDF prints "गति" from these fields; they must reach the worker payload.
  assert(
    typeof defaultJson.data?.planets?.sun?.dailySpeed === 'number' &&
      defaultJson.data?.planets?.sun?.isRetrograde === false,
    'Sun exposes daily speed and is never retrograde'
  );
  assert(
    defaultJson.data?.planets?.moon?.isRetrograde === false,
    'Moon is never marked retrograde'
  );
  assert(
    defaultJson.data?.planets?.rahu?.isRetrograde === true &&
      defaultJson.data?.planets?.ketu?.isRetrograde === true,
    'Rahu and Ketu are always retrograde'
  );

  // Test 3.2: Custom Raman Ayanamsa + Topocentric
  const customRes = await app.request('/api/v1/public/astrology/astro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      year: 2026,
      month: 5,
      day: 15,
      hour: 12,
      minute: 0,
      latitude: 28.6139,
      longitude: 77.209,
      ayanamsa: 'RAMAN',
      calculationMode: 'topocentric',
    }),
  });
  const customJson = await customRes.json();
  assert(customRes.status === 200, 'Custom Raman astro calculation returned 200 OK');
  assert(
    customJson.data?.ayanamsa?.system === 'RAMAN' &&
      customJson.data?.calculationMode === 'topocentric',
    'Custom calculation confirmed RAMAN and topocentric frame'
  );

  // Compare Moon nirayana longitude between Lahiri and Raman:
  // Raman ayanamsa is smaller than Lahiri, so nirayana lon (sayana - ayanamsa) is greater under Raman.
  const moonLahiri = defaultJson.data?.planets?.moon?.nirayana;
  const moonRaman = customJson.data?.planets?.moon?.nirayana;
  assert(moonLahiri !== moonRaman, 'Planetary nirayana positions differ between Lahiri and Raman systems');

  // ---------------------------------------------------------------------------
  // Part 4: Deep Report & Asynchronous PDF Generation Pipeline
  // ---------------------------------------------------------------------------
  console.log('\n--- 4. Testing Deep Report & Async PDF Export ---');
  const reportRes = await app.request('/api/v1/public/astrology/reports/deep', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nativeName: 'Pandit Test Jataka',
      year: 1992,
      month: 8,
      day: 20,
      hour: 14,
      minute: 15,
      place: 'Biaora, MP',
      latitude: 23.9167,
      longitude: 76.9167,
      timezoneOffset: 5.5,
      ayanamsa: 'KP',
      calculationMode: 'geocentric',
      exportPdf: true,
    }),
  });
  const reportJson = await reportRes.json();
  assert(reportRes.status === 202, 'Deep report with PDF export returned HTTP 202 Accepted');
  assert(Boolean(reportJson.data?.jobId), 'Job ID returned for background PDF processing');
  assert(reportJson.data?.report?.ayanamsa?.system === 'KP', 'Report generated with requested KP Ayanamsa');
  assert(reportJson.data?.report?.calculationMode === 'geocentric', 'Report generated with requested Geocentric frame');

  const jobId = reportJson.data?.jobId;

  // ---------------------------------------------------------------------------
  // Part 5: Worker Webhook Callback & Media Files Registration
  // ---------------------------------------------------------------------------
  console.log('\n--- 5. Testing Worker Callback & Media Files Storage ---');
  const dummyFileName = `horoscope_${jobId}_test.pdf`;
  const vaultDir = path.resolve(env.STORAGE_VAULT_PATH, 'public', 'astrology_reports');
  if (!fs.existsSync(vaultDir)) {
    fs.mkdirSync(vaultDir, { recursive: true });
  }
  const dummyFilePath = path.join(vaultDir, dummyFileName);
  fs.writeFileSync(dummyFilePath, '%PDF-1.4\n% NASVEN Sovereign Vedic Test PDF\n%%EOF');

  const callbackRes = await app.request('/api/v1/jobs/internal/callback', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Secret': env.INTERNAL_WORKER_SECRET,
    },
    body: JSON.stringify({
      jobId,
      status: 'COMPLETED',
      result: {
        file_name: dummyFileName,
        file_path: dummyFilePath,
        file_size: fs.statSync(dummyFilePath).size,
        native_name: 'Pandit Test Jataka',
        storage_key: `public/astrology_reports/${dummyFileName}`,
        is_public: true,
      },
    }),
  });
  const callbackJson = await callbackRes.json();
  assert(callbackRes.status === 200, 'Worker webhook callback accepted (200 OK)');

  // Verify job updated in PostgreSQL
  const checkJob = await db.query('SELECT * FROM system_jobs WHERE id = $1', [jobId]);
  assert(checkJob.rows[0]?.status === 'COMPLETED', 'system_jobs status updated to COMPLETED');
  const outputFileId = checkJob.rows[0]?.output_file_id;
  assert(Boolean(outputFileId), `output_file_id indexed in database: ${outputFileId}`);

  // Test 5.2: Stream PDF via Storage Controller by fileId
  const streamRes = await app.request(`/api/v1/storage/public/${outputFileId}`);
  assert(streamRes.status === 200, 'Public storage controller streams PDF by UUID (HTTP 200)');
  assert(streamRes.headers.get('content-type') === 'application/pdf', 'Content-Type is application/pdf');

  // Test 5.3: Stream PDF by direct filename fallback
  const streamByNameRes = await app.request(`/api/v1/storage/public/${dummyFileName}`);
  assert(streamByNameRes.status === 200, 'Public storage controller streams PDF by filename fallback (HTTP 200)');

  // Cleanup test file
  try {
    fs.unlinkSync(dummyFilePath);
  } catch {
    // Ignore cleanup error
  }

  console.log(`\n================================================================`);
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

run().catch((err) => {
  console.error('[FATAL ERROR IN TEST SUITE]:', err);
  process.exit(1);
});

