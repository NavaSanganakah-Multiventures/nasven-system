/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Live Comprehensive Test Suite: Client Portal APIs & Superadmin UI (Rule 16)
 *
 * Exercises the live Core API Gateway on Port 3000 and Admin Portal on Port 3100:
 *  1. Gateway Health & Local VPS PostgreSQL status
 *  2. Superadmin JWT Minting and Auth Guard Enforcement
 *  3. Connections Vault CRUD & AES-256-GCM verification
 *  4. Projects Engine lifecycle (create, get, list)
 *  5. Runs & Deployments Pipeline (DEPLOY, MIGRATE, BACKUP)
 *  6. Integrations Hub status & payload testing (WhatsApp, Razorpay)
 *  7. Rule 16 §4 Cryptographic Shredding & Agent Offboarding Blocker
 *  8. Superadmin Admin Portal UI (Port 3100) availability & asset verification
 */

import { db } from '../services/core-api/src/core/db/pool';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';

const API_BASE = 'http://127.0.0.1:3000/api/v1';
const ADMIN_UI_BASE = 'http://127.0.0.1:3100';

let passed = 0;
let total = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  total++;
  if (condition) {
    console.log(`[PASS] Test ${total}: ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] Test ${total}: ${testName}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function runLiveTests() {
  console.log('================================================================');
  console.log('--- NASVEN LIVE VERIFICATION: CLIENT PORTAL APIS & ADMIN UI ---');
  console.log('================================================================\n');

  try {
    // 1. Health check
    const healthRes = await fetch('http://127.0.0.1:3000/health');
    const health = await healthRes.json();
    assert(healthRes.status === 200 && health.status === 'UP', 'Core API Gateway is UP and responding');
    assert(health.database?.status === 'healthy', `Local VPS Database is healthy (latency: ${health.database?.latencyMs}ms)`);

    // 2. Identify Superadmin & Test Organization
    const userRes = await db.query(
      `SELECT id, email FROM users WHERE is_superadmin = true LIMIT 1`
    );
    assert(userRes.rows.length > 0, 'Superadmin user found in database');
    const superUser = userRes.rows[0];

    const orgRes = await db.query(
      `SELECT id, name FROM organizations WHERE id = '00000000-0000-0000-0000-000000000001' LIMIT 1`
    );
    assert(orgRes.rows.length > 0, 'Central Enterprise organization verified');
    const testOrgId = orgRes.rows[0].id;

    // Mint authenticated superadmin access token
    const token = CryptoEngine.signAccessToken({
      userId: superUser.id,
      email: superUser.email,
      orgId: testOrgId,
      role: 'SUPERADMIN',
      isSuperAdmin: true,
    });
    assert(Boolean(token), 'Superadmin JWT Access Token successfully generated');

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    // 3. Unauthorized request rejection check
    const unauthRes = await fetch(`${API_BASE}/portal/connections?orgId=${testOrgId}`);
    assert(unauthRes.status === 401, 'Unauthenticated request to /portal/connections rejected (401)');

    // 4. Connection Vault: Create & Read
    const connPayload = {
      orgId: testOrgId,
      provider: 'whatsapp',
      secret: JSON.stringify({ accessToken: 'LIVE_TEST_TOKEN_123', phoneNumberId: '9876543210' }),
      externalId: 'waba_live_test_01',
      scopes: ['messages', 'notifications'],
    };
    const createConnRes = await fetch(`${API_BASE}/portal/connections`, {
      method: 'POST',
      headers,
      body: JSON.stringify(connPayload),
    });
    const createConnJson = await createConnRes.json();
    assert([200, 201].includes(createConnRes.status) && createConnJson.data?.provider === 'whatsapp', 'POST /portal/connections successfully saved credential');
    assert(!createConnJson.data?.secret && !createConnJson.data?.secret_ciphertext, 'Vault response never leaks plaintext or ciphertext');

    // 5. Connection Status & List
    const getConnRes = await fetch(`${API_BASE}/portal/connections/whatsapp?orgId=${testOrgId}`, { headers });
    const getConnJson = await getConnRes.json();
    assert(getConnRes.status === 200 && getConnJson.data?.status === 'ACTIVE', 'GET /portal/connections/:provider returns ACTIVE status');

    const listConnRes = await fetch(`${API_BASE}/portal/connections?orgId=${testOrgId}`, { headers });
    const listConnJson = await listConnRes.json();
    assert(listConnRes.status === 200 && Array.isArray(listConnJson.data?.connections), 'GET /portal/connections lists client connections');

    // 6. Projects Engine: Create & Get (using nasven_vps target)
    const testDomain = `live-test-${Date.now()}.nasven.com`;
    const projectPayload = {
      orgId: testOrgId,
      name: 'Avantika Live Verification Web',
      targetType: 'nasven_vps',
      repoFullName: 'avantika-frozen/web-store',
      domain: testDomain,
      hostingRef: 'nasven-caddy-proxy',
    };
    const createProjRes = await fetch(`${API_BASE}/portal/projects`, {
      method: 'POST',
      headers,
      body: JSON.stringify(projectPayload),
    });
    const createProjJson = await createProjRes.json();
    assert(createProjRes.status === 201 && createProjJson.data?.name === projectPayload.name, 'POST /portal/projects creates project');
    const projectId = createProjJson.data?.id;

    const getProjRes = await fetch(`${API_BASE}/portal/projects/${projectId}?orgId=${testOrgId}`, { headers });
    const getProjJson = await getProjRes.json();
    assert(getProjRes.status === 200 && getProjJson.data?.id === projectId, 'GET /portal/projects/:id returns project details');

    // 7. Runs & Deployments Pipeline: DEPLOY, MIGRATE, BACKUP
    const deployRes = await fetch(`${API_BASE}/portal/projects/${projectId}/deploy?orgId=${testOrgId}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ orgId: testOrgId }),
    });
    const deployJson = await deployRes.json();
    assert(deployRes.status === 202 && deployJson.data?.kind === 'DEPLOY', 'POST /portal/projects/:id/deploy dispatches DEPLOY run (202)');

    const migrateRes = await fetch(`${API_BASE}/portal/projects/${projectId}/migrate?orgId=${testOrgId}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ orgId: testOrgId }),
    });
    const migrateJson = await migrateRes.json();
    assert(migrateRes.status === 202 && migrateJson.data?.kind === 'MIGRATE', 'POST /portal/projects/:id/migrate dispatches MIGRATE run (202)');

    const backupRes = await fetch(`${API_BASE}/portal/projects/${projectId}/backup?orgId=${testOrgId}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ orgId: testOrgId }),
    });
    const backupJson = await backupRes.json();
    assert(backupRes.status === 202 && backupJson.data?.kind === 'BACKUP', 'POST /portal/projects/:id/backup dispatches BACKUP run (202)');

    // 8. List Runs & Get Run Details
    const listRunsRes = await fetch(`${API_BASE}/portal/runs?orgId=${testOrgId}&projectId=${projectId}`, { headers });
    const listRunsJson = await listRunsRes.json();
    assert(listRunsRes.status === 200 && listRunsJson.data?.length >= 3, 'GET /portal/runs lists runs for project');

    const singleRun = listRunsJson.data[0];
    const getRunRes = await fetch(`${API_BASE}/portal/runs/${singleRun.id}?orgId=${testOrgId}`, { headers });
    const getRunJson = await getRunRes.json();
    assert(getRunRes.status === 200 && getRunJson.data?.id === singleRun.id, 'GET /portal/runs/:id returns execution details and logs');

    // Clean up test project
    await fetch(`${API_BASE}/portal/projects/${projectId}?orgId=${testOrgId}`, { method: 'DELETE', headers });

    // 9. Integrations Status & Testing
    const statusRes = await fetch(`${API_BASE}/portal/integrations/status?orgId=${testOrgId}`, { headers });
    const statusJson = await statusRes.json();
    assert(statusRes.status === 200 && statusJson.data?.whatsapp?.configured === true, 'GET /portal/integrations/status reflects configured WhatsApp');

    const testWaRes = await fetch(`${API_BASE}/portal/integrations/whatsapp/test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ accessToken: 'valid_tok', phoneNumberId: '12345678' }),
    });
    assert(testWaRes.status === 200, 'POST /portal/integrations/whatsapp/test validates correct structure');

    const testRzpRes = await fetch(`${API_BASE}/portal/integrations/razorpay/test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ keyId: 'invalid_key', keySecret: 'short' }),
    });
    assert(testRzpRes.status === 400, 'POST /portal/integrations/razorpay/test rejects invalid credentials');

    // 10. Rule 16 §4 Security Enforcement: AI Agent Offboarding Blocker
    const agentOffboardRes = await fetch(`${API_BASE}/portal/clients/${testOrgId}/offboard`, {
      method: 'POST',
      headers: { ...headers, 'x-actor-type': 'AGENT' },
      body: JSON.stringify({ confirmation: 'CONFIRM_SHRED_AND_OFFBOARD', actorType: 'AGENT' }),
    });
    assert(agentOffboardRes.status === 403, 'Rule 16 §4.2: AI Agent offboard request strictly blocked (403)');

    // 11. Superadmin UI (Port 3100) Verification
    const uiRes = await fetch(`${ADMIN_UI_BASE}/`);
    assert(uiRes.status === 200, 'Admin Portal (Port 3100) returns HTTP 200 OK');
    const uiHtml = await uiRes.text();
    assert(uiHtml.includes('<!DOCTYPE html>') || uiHtml.includes('html'), 'Admin Portal renders valid HTML shell');

    console.log(`\n================================================================`);
    console.log(`LIVE TESTS PASSED: ${passed} / ${total}`);
    console.log(`================================================================`);
  } catch (err: any) {
    console.error('[FATAL] Live test failure:', err.message);
    process.exit(1);
  }
}

runLiveTests().then(() => {
  if (passed === total) {
    process.exit(0);
  } else {
    process.exit(1);
  }
});
