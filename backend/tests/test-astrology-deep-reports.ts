/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Vedic Astrology Deep Reports & PDF Generation Pipeline
 * Tests:
 * 1. POST /api/v1/public/astrology/reports/deep (sync mode with exportPdf = false) returns 200 OK
 * 2. Planetary longitudes, Lagna, Yogas, Doshas, and zero-gemstone OPC compliance are verified
 * 3. POST /api/v1/public/astrology/reports/deep (async mode with exportPdf = true) returns 202 Accepted with jobId
 * 4. GET /api/v1/public/astrology/reports/:job_id returns PENDING status
 * 5. POST /api/v1/jobs/internal/callback updates job to COMPLETED
 * 6. GET /api/v1/public/astrology/reports/:job_id returns COMPLETED status with downloadUrl
 */

import { app } from '../services/core-api/src/index';
import { env } from '../services/core-api/src/core/config/env';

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
  console.log('\n===== RUNNING ASTROLOGY DEEP REPORTS & PDF PIPELINE TEST SUITE =====\n');
  const stamp = Date.now();
  const email = `astro.deep.${stamp}@nasven.com`;
  const password = 'AstroDeepPassword@123';

  // 1. Register test user to obtain valid Bearer token
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Acharya Seeker',
      email,
      password,
      orgName: 'Vedic Research Foundation',
    }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201 && regJson.success, 'Test user registered (201)');

  const verifyRes = await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  assert(verifyRes.status === 200, 'Test user verified email');

  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginJson = await loginRes.json();
  const token: string = loginJson.data?.tokens?.accessToken;
  assert(Boolean(token), 'JWT Access token obtained');

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const birthPayload = {
    nativeName: 'Pandit Dheerendra Shastri',
    year: 1996,
    month: 7,
    day: 4,
    hour: 9,
    minute: 15,
    place: 'Chhatarpur, MP, India',
    latitude: 24.9167,
    longitude: 79.5833,
    timezoneOffset: 5.5,
  };

  // 2. Test Synchronous Deep Report (exportPdf: false)
  console.log('\n--- 1. Testing Synchronous Deep Report ---');
  const syncRes = await app.request('/api/v1/public/astrology/reports/deep', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      ...birthPayload,
      exportPdf: false,
    }),
  });
  const syncJson = await syncRes.json();
  assert(syncRes.status === 200 && syncJson.success, 'Sync deep report returned 200 OK');
  assert(Boolean(syncJson.data?.lagnaRashi), `Lagna Rashi computed: ${syncJson.data?.lagnaRashi}`);
  assert(Boolean(syncJson.data?.planets?.sun), 'Sun planetary positions present');
  assert(
    syncJson.data?.lifeStone === undefined && syncJson.data?.beneficStone === undefined,
    'Gemstone fields omitted from deep report payload under Rule 20'
  );
  assert(Array.isArray(syncJson.data?.yogas), `Yogas list present (${syncJson.data?.totalYogas || 0} yogas found)`);
  assert(Boolean(syncJson.data?.doshas?.manglik), 'Manglik dosha analysis present');

  // 3. Test Asynchronous Deep Report with PDF Dispatch (exportPdf: true)
  console.log('\n--- 2. Testing Asynchronous Deep Report & PDF Dispatch ---');
  const asyncRes = await app.request('/api/v1/public/astrology/reports/deep', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      ...birthPayload,
      exportPdf: true,
    }),
  });
  const asyncJson = await asyncRes.json();
  assert(asyncRes.status === 202 && asyncJson.success, 'Async report dispatch returned 202 Accepted');
  const jobId = asyncJson.data?.jobId;
  assert(Boolean(jobId), `Dispatched Job ID received: ${jobId}`);
  assert(asyncJson.data?.status === 'PENDING', 'Initial job status is PENDING');

  // 4. Test Querying Job Status
  console.log('\n--- 3. Testing Report Job Status Query ---');
  const statusRes = await app.request(`/api/v1/public/astrology/reports/${jobId}`, {
    method: 'GET',
    headers: authHeaders,
  });
  const statusJson = await statusRes.json();
  assert(statusRes.status === 200 && statusJson.success, 'Job status endpoint returned 200 OK');
  assert(statusJson.data?.jobId === jobId, 'Job ID matches query');
  assert(statusJson.data?.status === 'PENDING', 'Job status is PENDING');

  // 5. Simulate Heavy Worker Callback to Complete PDF Job
  console.log('\n--- 4. Testing Worker Callback Simulation ---');
  const mockFileName = `horoscope_${jobId}_test.pdf`;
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
        file_name: mockFileName,
        file_size: 32450,
        native_name: birthPayload.nativeName,
        download_url: `/api/v1/storage/public/${mockFileName}`,
      },
    }),
  });
  const callbackJson = await callbackRes.json();
  assert(callbackRes.status === 200 && callbackJson.success, 'Worker callback processed successfully');

  // 6. Test Querying Completed Job Status
  console.log('\n--- 5. Verifying Completed Status & Download URL ---');
  const completedStatusRes = await app.request(`/api/v1/public/astrology/reports/${jobId}`, {
    method: 'GET',
    headers: authHeaders,
  });
  const completedJson = await completedStatusRes.json();
  assert(completedStatusRes.status === 200 && completedJson.success, 'Completed job check returned 200');
  assert(completedJson.data?.status === 'COMPLETED', 'Job status updated to COMPLETED');
  assert(
    completedJson.data?.downloadUrl === `/api/v1/storage/public/${mockFileName}`,
    `Download URL populated correctly: ${completedJson.data?.downloadUrl}`
  );

  console.log('\n=============================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('=============================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
