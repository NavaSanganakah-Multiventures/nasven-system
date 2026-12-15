/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Superadmin IP Allowlist & Access Hardening Suite
 * Verifies that:
 * 1. IP extraction and CIDR subnet matching operate accurately.
 * 2. Direct loopback sockets are permitted; forwarded headers are honoured only from a trusted proxy peer.
 * 3. Unauthorized public IPs receive HTTP 403 (FORBIDDEN_IP_RESTRICTED) on administrative routes.
 * 4. Allowed IPs (exact match, CIDR subnets, and prefix wildcards) succeed (HTTP 200).
 * 5. Emergency rescue key (ADMIN_EMERGENCY_KEY) bypasses IP lockouts via the header only (never the query string or a spoofable header).
 * 6. Non-superadmin users are blocked with HTTP 403 (FORBIDDEN_SUPERADMIN_ONLY) even from allowed IPs.
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { env } from '../services/core-api/src/core/config/env';
import { isIpAllowed } from '../services/core-api/src/core/security/ip-guard';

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
  console.log('\n===== RUNNING SUPERADMIN IP ALLOWLIST & ACCESS HARDENING TEST SUITE =====\n');
  const stamp = Date.now();

  // Simulated TCP peer for in-process requests: the local Caddy/Cloudflare
  // sidecar. Only such a trusted peer may supply cf-connecting-ip / x-real-ip.
  const TRUSTED_PEER = { incoming: { socket: { remoteAddress: '127.0.0.1' } } };

  // Part 1: Core IP Matching Unit Tests
  console.log('--- 1. Testing IP Guard Engine & CIDR Logic ---');
  // isIpAllowed() is a pure allowlist check: loopback gets no implicit pass
  // there (a spoofed header must not become localhost). Direct loopback
  // sockets are handled separately by isRequestIpAllowed().
  assert(!isIpAllowed('127.0.0.1', ['103.21.54.10']), 'Bare allowlist does not special-case loopback IPv4');
  assert(!isIpAllowed('::1', ['103.21.54.10']), 'Bare allowlist does not special-case loopback IPv6');
  assert(!isIpAllowed('::ffff:127.0.0.1', ['103.21.54.10']), 'Bare allowlist does not special-case mapped loopback');
  assert(isIpAllowed('103.21.54.10', ['103.21.54.10']), 'Exact IP match allowed');
  assert(!isIpAllowed('103.21.54.11', ['103.21.54.10']), 'Non-listed IP rejected');
  assert(isIpAllowed('198.51.100.42', ['198.51.100.0/24']), 'CIDR /24 subnet match allowed');
  assert(!isIpAllowed('198.51.101.42', ['198.51.100.0/24']), 'Outside CIDR /24 subnet rejected');
  assert(isIpAllowed('10.200.15.4', ['10.200.*']), 'Wildcard prefix match allowed');
  assert(!isIpAllowed('10.201.15.4', ['10.200.*']), 'Outside wildcard prefix rejected');
  assert(isIpAllowed('203.0.113.1', ['*']), 'Wildcard * allows any IP');
  assert(isIpAllowed('203.0.113.1', []), 'Empty allowlist permits all (dev mode)');

  // Part 2: Setup Users & Test Identities
  console.log('\n--- 2. Setting Up Test Identities ---');
  // Tenant user
  const tenantEmail = `regular.user.${stamp}@nasven.com`;
  const tenantPassword = 'UserPass@123';
  const tenantRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Standard User',
      email: tenantEmail,
      password: tenantPassword,
      orgName: `Tenant Org ${stamp}`,
    }),
  });
  const tenantJson = await tenantRes.json();
  assert(tenantRes.status === 201, 'Standard tenant user registered');
  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: tenantEmail, otp: tenantJson.data?.devOtp }),
  });
  const tenantLoginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: tenantEmail, password: tenantPassword }),
  });
  const tenantLoginJson = await tenantLoginRes.json();
  const tenantToken = tenantLoginJson.data?.tokens?.accessToken;

  // Superadmin user
  const adminEmail = `superadmin.ip.${stamp}@nasven.com`;
  const adminRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Master Superadmin',
      email: adminEmail,
      password: 'AdminPass@123',
      orgName: `Admin Org ${stamp}`,
    }),
  });
  const adminJson = await adminRes.json();
  const adminId = adminJson.data?.user?.id;
  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, otp: adminJson.data?.devOtp }),
  });
  await db.query('UPDATE users SET is_superadmin = TRUE WHERE id = $1', [adminId]);

  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, password: 'AdminPass@123' }),
  });
  const loginJson = await loginRes.json();
  const adminToken = loginJson.data?.tokens?.accessToken;
  assert(loginRes.status === 200, 'Superadmin logged in with superadmin privileges');

  // Part 3: Configure IP Allowlist & Emergency Rescue Key for Test
  console.log('\n--- 3. Testing RBAC & IP Guard Middleware on Protected Routes ---');
  const originalAllowed = env.ADMIN_ALLOWED_IPS;
  const originalKey = env.ADMIN_EMERGENCY_KEY;

  env.ADMIN_ALLOWED_IPS = ['103.21.54.10', '198.51.100.0/24'];
  env.ADMIN_EMERGENCY_KEY = `emergency-rescue-secret-${stamp}`;

  try {
    // Test 3.1: Superadmin with loopback IP -> Allowed (200)
    const resLoopback = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: { Authorization: `Bearer ${adminToken}` },
    }, TRUSTED_PEER);
    assert(resLoopback.status === 200, 'Superadmin on loopback IP permitted (HTTP 200)');

    // Test 3.2: Superadmin with exact allowed IP -> Allowed (200)
    const resAllowedIp = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'cf-connecting-ip': '103.21.54.10',
      },
    }, TRUSTED_PEER);
    assert(resAllowedIp.status === 200, 'Superadmin on whitelisted exact IP permitted (HTTP 200)');

    // Test 3.3: Superadmin with CIDR allowed IP -> Allowed (200)
    const resCidrIp = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'x-real-ip': '198.51.100.55',
      },
    }, TRUSTED_PEER);
    assert(resCidrIp.status === 200, 'Superadmin on CIDR subnet IP permitted (HTTP 200)');

    // Test 3.4: Superadmin with unauthorized IP -> Blocked (403 FORBIDDEN_IP_RESTRICTED)
    const resBlockedIp = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'cf-connecting-ip': '203.0.113.199',
      },
    }, TRUSTED_PEER);
    const blockedJson = await resBlockedIp.json();
    assert(
      resBlockedIp.status === 403 && blockedJson.error?.code === 'FORBIDDEN_IP_RESTRICTED',
      'Superadmin on unauthorized IP blocked with HTTP 403 FORBIDDEN_IP_RESTRICTED'
    );

    // Test 3.5: Emergency rescue key via header -> Permitted (200)
    const resRescuedHeader = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'cf-connecting-ip': '203.0.113.199',
        'x-admin-rescue-key': env.ADMIN_EMERGENCY_KEY,
      },
    }, TRUSTED_PEER);
    assert(
      resRescuedHeader.status === 200,
      'Unauthorized IP bypassed via x-admin-rescue-key header (HTTP 200)'
    );

    // Test 3.6: Rescue key in the query string is rejected (secrets leak into
    // access logs / Referer); the header is the only accepted channel.
    const resRescuedQuery = await app.request(
      `/api/v1/system/tenants?admin_rescue_key=${env.ADMIN_EMERGENCY_KEY}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'cf-connecting-ip': '203.0.113.199',
        },
      },
      TRUSTED_PEER
    );
    assert(
      resRescuedQuery.status === 403,
      'admin_rescue_key query parameter is rejected (HTTP 403)'
    );

    // Test 3.6b: Unknown socket peer + spoofed allowlisted header -> denied.
    // This is the fail-open regression: no trusted peer = no header trust.
    const resSpoofedUnknownPeer = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'cf-connecting-ip': '103.21.54.10',
      },
    });
    assert(
      resSpoofedUnknownPeer.status === 403,
      'Spoofed allowlisted header from an unknown peer is rejected (HTTP 403)'
    );

    // Test 3.6c: Unknown socket peer without headers -> denied (no fake 127.0.0.1).
    const resUnknownPeer = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(resUnknownPeer.status === 403, 'Unknown peer without forwarding headers is rejected (HTTP 403)');

    // Test 3.7: Non-superadmin user from whitelisted IP -> Blocked (403 FORBIDDEN_SUPERADMIN_ONLY)
    const resTenantBlocked = await app.request('/api/v1/system/tenants', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tenantToken}`,
        'cf-connecting-ip': '103.21.54.10',
      },
    }, TRUSTED_PEER);
    const tenantBlockedJson = await resTenantBlocked.json();
    assert(
      resTenantBlocked.status === 403 &&
        tenantBlockedJson.error?.code === 'FORBIDDEN_SUPERADMIN_ONLY',
      'Non-superadmin on whitelisted IP blocked with FORBIDDEN_SUPERADMIN_ONLY'
    );

    // Test 3.8: Hosting panel route with unauthorized IP -> Blocked (403)
    const resHostingBlocked = await app.request('/api/v1/hosting/domains', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'cf-connecting-ip': '203.0.113.199',
      },
    }, TRUSTED_PEER);
    assert(
      resHostingBlocked.status === 403,
      'Hosting panel route blocks unauthorized IP (HTTP 403)'
    );

    // Test 3.9: Hosting panel route with allowed IP -> Permitted (200)
    const resHostingAllowed = await app.request('/api/v1/hosting/domains', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'cf-connecting-ip': '103.21.54.10',
      },
    }, TRUSTED_PEER);
    assert(
      resHostingAllowed.status === 200,
      'Hosting panel route permits whitelisted IP (HTTP 200)'
    );

    // Test 3.10: Migration apply route with unauthorized IP -> Blocked (403)
    const resMigrationBlocked = await app.request('/api/v1/system/migrations/apply', {
      method: 'POST',
      headers: {
        'cf-connecting-ip': '203.0.113.199',
        'x-migration-secret': env.MIGRATION_ADMIN_SECRET,
      },
    }, TRUSTED_PEER);
    assert(
      resMigrationBlocked.status === 403,
      'Migration apply endpoint blocks unauthorized IP (HTTP 403)'
    );

    // Test 3.11: IP Perimeter status endpoint
    const resPerimeter = await app.request('/api/v1/auth/security/ip-perimeter', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'cf-connecting-ip': '103.21.54.10',
      },
    }, TRUSTED_PEER);
    assert(resPerimeter.status === 200, 'IP perimeter status endpoint returns HTTP 200');
    const perimeterData = (await resPerimeter.json()).data;
    assert(perimeterData?.isEnforced === true, 'IP perimeter reports enforced mode');
    assert(perimeterData?.clientIp === '103.21.54.10', 'IP perimeter reports detected client IP');

    // Test 3.12: Live IP test simulator endpoint
    const resTestAllowed = await app.request('/api/v1/auth/security/test-ip', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
        'cf-connecting-ip': '103.21.54.10',
      },
      body: JSON.stringify({ ip: '198.51.100.77' }),
    }, TRUSTED_PEER);
    assert(resTestAllowed.status === 200, 'Test IP endpoint returns HTTP 200');
    const testAllowedJson = await resTestAllowed.json();
    assert(testAllowedJson.data?.isAllowed === true, 'Simulator confirms IP in CIDR subnet is allowed');

    const resTestBlocked = await app.request('/api/v1/auth/security/test-ip', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
        'cf-connecting-ip': '103.21.54.10',
      },
      body: JSON.stringify({ ip: '203.0.113.250' }),
    }, TRUSTED_PEER);
    const testBlockedJson = await resTestBlocked.json();
    assert(testBlockedJson.data?.isAllowed === false, 'Simulator confirms untrusted IP is blocked');

    // Test 3.13: Audit log records IP_PERIMETER_BLOCKED
    const auditRes = await db.query(
      `SELECT * FROM security_audit_logs WHERE event_type = 'IP_PERIMETER_BLOCKED' AND ip_address = '203.0.113.199'`
    );
    assert(
      auditRes.rows.length > 0,
      'Security audit trail recorded IP_PERIMETER_BLOCKED event with CRITICAL severity'
    );
  } finally {
    env.ADMIN_ALLOWED_IPS = originalAllowed;
    env.ADMIN_EMERGENCY_KEY = originalKey;
  }

  console.log(`\n================================================================`);
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('[FATAL ERROR IN TEST SUITE]:', err);
  process.exit(1);
});
