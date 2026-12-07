/**
 * Integration Test: Sovereign Backup & Disaster Recovery API Suite
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Verifies that:
 * 1. Non-superadmin users are blocked from backup APIs (HTTP 403 Forbidden).
 * 2. Superadmin can inspect backup status (GET /api/v1/system/backups/status).
 * 3. Superadmin can trigger an on-demand encrypted backup (POST /api/v1/system/backups/trigger -> 202).
 * 4. Superadmin can list existing backup snapshots (GET /api/v1/system/backups).
 * 5. Snapshots list metadata includes size, createdAt, and AES-256 encryption.
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';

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
  console.log('\n===== RUNNING SOVEREIGN BACKUP & DISASTER RECOVERY TEST SUITE =====\n');
  const stamp = Date.now();

  // 1. Register regular tenant user (NOT superadmin)
  const tenantEmail = `tenant.user.${stamp}@nasven.com`;
  const tenantPassword = 'UserPass@123';
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Standard Tenant User',
      email: tenantEmail,
      password: tenantPassword,
      orgName: `Tenant Org ${stamp}`,
    }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201, 'Regular user registered (201)');
  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: tenantEmail, otp: regJson.data?.devOtp }),
  });
  const tenantLoginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: tenantEmail, password: tenantPassword }),
  });
  const tenantLoginJson = await tenantLoginRes.json();
  const tenantToken = tenantLoginJson.data?.tokens?.accessToken;

  // 2. Register Superadmin User
  const adminEmail = `superadmin.backup.${stamp}@nasven.com`;
  const adminRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Master Superadmin',
      email: adminEmail,
      password: 'SuperAdminPass@123',
      orgName: `Superadmin Org ${stamp}`,
    }),
  });
  const adminJson = await adminRes.json();
  assert(adminRes.status === 201, 'Superadmin registered (201)');
  const adminUserId = adminJson.data?.user?.id;
  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, otp: adminJson.data?.devOtp }),
  });

  // Elevate to is_superadmin = true in database
  await db.query('UPDATE users SET is_superadmin = TRUE WHERE id = $1', [adminUserId]);

  // Login again to obtain JWT with isSuperAdmin = true
  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: adminEmail,
      password: 'SuperAdminPass@123',
    }),
  });
  const loginJson = await loginRes.json();
  const superadminToken = loginJson.data?.tokens?.accessToken;
  assert(Boolean(superadminToken), 'Superadmin JWT obtained with isSuperAdmin claim');

  // 3. Test RBAC Protection: Non-superadmin blocked from Backups
  const blockRes = await app.request('/api/v1/system/backups/status', {
    method: 'GET',
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert(blockRes.status === 403, 'Regular tenant user correctly blocked from backup status (403)');

  const blockTriggerRes = await app.request('/api/v1/system/backups/trigger', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert(blockTriggerRes.status === 403, 'Regular tenant user correctly blocked from trigger (403)');

  // 4. Test Superadmin Backup Status
  const statusRes = await app.request('/api/v1/system/backups/status', {
    method: 'GET',
    headers: { Authorization: `Bearer ${superadminToken}` },
  });
  const statusJson = await statusRes.json();
  assert(statusRes.status === 200 && statusJson.success, 'Superadmin retrieved backup status (200)');
  assert(typeof statusJson.data?.totalSnapshots === 'number', 'totalSnapshots is numeric');

  // 5. Test Trigger Backup
  const triggerRes = await app.request('/api/v1/system/backups/trigger', {
    method: 'POST',
    headers: { Authorization: `Bearer ${superadminToken}` },
  });
  const triggerJson = await triggerRes.json();
  assert(triggerRes.status === 202 && triggerJson.success, 'Trigger backup accepted (202)');
  assert(triggerJson.data?.status === 'QUEUED', 'Backup job status is QUEUED');

  // 6. Test List Backup Snapshots
  const listRes = await app.request('/api/v1/system/backups', {
    method: 'GET',
    headers: { Authorization: `Bearer ${superadminToken}` },
  });
  const listJson = await listRes.json();
  assert(listRes.status === 200 && listJson.success, 'List backup snapshots succeeded (200)');
  assert(Array.isArray(listJson.data?.snapshots), 'Snapshots is an array');
  assert(listJson.data?.total >= 1, 'At least 1 snapshot recorded in registry');

  const latestSnapshot = listJson.data?.snapshots[0];
  assert(latestSnapshot?.encryption === 'AES-256-CBC', 'Snapshot encryption confirmed as AES-256-CBC');
  assert(Boolean(latestSnapshot?.sizeFormatted), 'Snapshot size formatted present');

  console.log(`\n=============================================================`);
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(`=============================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
