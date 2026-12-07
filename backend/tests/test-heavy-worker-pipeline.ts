/**
 * Integration Test: Heavy Worker Async Pipeline & Job Lifecycle
 * Verifies:
 * 1. POST /api/v1/jobs/dispatch inserts into PostgreSQL system_jobs and returns 202 Accepted.
 * 2. GET /api/v1/jobs/:job_id retrieves live job record.
 * 3. GET /api/v1/jobs lists all jobs for the tenant organization.
 * 4. POST /api/v1/jobs/internal/callback rejects calls without X-Internal-Secret (403).
 * 5. POST /api/v1/jobs/internal/callback updates job to COMPLETED with execution payload.
 * 6. Verification of updated database record.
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
  console.log('\n===== RUNNING HEAVY WORKER ASYNC PIPELINE TEST SUITE =====\n');
  const stamp = Date.now();
  const email = `worker.test.${stamp}@nasven.com`;
  const password = 'WorkerPassword@123';

  // 1. Register test tenant
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Compute Master',
      email,
      password,
      orgName: 'Compute Labs Pvt Ltd',
    }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201 && regJson.success, 'Registration succeeded (201)');

  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginJson = await loginRes.json();
  const token: string = loginJson.data?.tokens?.accessToken;
  assert(Boolean(token), 'Access token received');

  const authHeader = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Dispatch heavy job
  const dispatchRes = await app.request('/api/v1/jobs/dispatch', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      jobType: 'PDF_INVOICE',
      payload: {
        invoiceId: `INV-${stamp}`,
        customerName: 'Shri Ram Infotech Solutions',
        totalAmount: 70800.0,
      },
    }),
  });
  const dispatchJson = await dispatchRes.json();
  assert(dispatchRes.status === 202 && dispatchJson.success, 'POST /jobs/dispatch returned 202 Accepted');

  const jobId = dispatchJson.data?.jobId;
  assert(Boolean(jobId), 'Job ID generated');
  assert(dispatchJson.data?.status === 'PENDING', 'Initial status is PENDING');

  // 3. Check job status from PostgreSQL
  const statusRes = await app.request(`/api/v1/jobs/${jobId}`, {
    method: 'GET',
    headers: authHeader,
  });
  const statusJson = await statusRes.json();
  assert(statusRes.status === 200 && statusJson.success, 'GET /jobs/:job_id returned 200 OK');
  assert(statusJson.data?.id === jobId, 'Job ID matches query');
  assert(statusJson.data?.job_type === 'PDF_INVOICE', 'Job type is PDF_INVOICE');
  assert(statusJson.data?.status === 'PENDING', 'Database status confirmed as PENDING');

  // 4. List organization jobs
  const listRes = await app.request('/api/v1/jobs', {
    method: 'GET',
    headers: authHeader,
  });
  const listJson = await listRes.json();
  assert(listRes.status === 200 && listJson.success, 'GET /jobs returned 200 OK');
  assert(Array.isArray(listJson.data) && listJson.data.length >= 1, 'Found at least 1 job for tenant');

  // 5. Worker callback unauthorized without secret
  const unauthRes = await app.request('/api/v1/jobs/internal/callback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId, status: 'COMPLETED' }),
  });
  assert(unauthRes.status === 403, 'Callback without secret rejected (403)');

  // 6. Worker callback with invalid secret rejected
  const badSecretRes = await app.request('/api/v1/jobs/internal/callback', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Secret': 'wrong-secret',
    },
    body: JSON.stringify({ jobId, status: 'COMPLETED' }),
  });
  assert(badSecretRes.status === 403, 'Callback with wrong secret rejected (403)');

  // 7. Worker callback with valid secret succeeds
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
        file_path: `/var/nasven/storage/private/invoices/invoice_${stamp}.pdf`,
        file_size: 4096,
        invoice_id: `INV-${stamp}`,
        pages: 2,
      },
    }),
  });
  const callbackJson = await callbackRes.json();
  assert(callbackRes.status === 200 && callbackJson.success, 'Valid worker callback succeeded (200)');

  // 8. Verify job status transitioned to COMPLETED in database
  const finalStatusRes = await app.request(`/api/v1/jobs/${jobId}`, {
    method: 'GET',
    headers: authHeader,
  });
  const finalJson = await finalStatusRes.json();
  assert(finalJson.data?.status === 'COMPLETED', 'Job status updated to COMPLETED');
  assert(finalJson.data?.result?.file_size === 4096, 'Job result metadata stored accurately');

  // 9. Validation error for missing jobType
  const invalidRes = await app.request('/api/v1/jobs/dispatch', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({ payload: {} }),
  });
  assert(invalidRes.status === 400, 'POST /jobs/dispatch without jobType returns 400');

  console.log('\n==================================================');
  console.log(`TOTAL PASSED: ${passed}`);
  console.log(`TOTAL FAILED: ${failed}`);
  console.log('==================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
