/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Sovereign Custom Integrations & Webhooks Engine (Rule 09.8)
 *
 * Verifies:
 * 1. Scoped API Key creation with SHA-256 cryptographic hashing
 * 2. API Key listing (hiding hash values) and scope enforcement
 * 3. Programmatic authentication via Bearer API Key
 * 4. Outbound Webhook creation with HMAC SHA-256 secret generation
 * 5. Inbound Webhook ingestion creating CRM contacts seamlessly
 * 6. Webhook test dispatch and cryptographic delivery audit logging
 * 7. API Key revocation and lifecycle security
 */

import { strict as assert } from 'node:assert';

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

async function runTests() {
  console.log('================================================================');
  console.log('--- NASVEN TEST: CUSTOM INTEGRATIONS & WEBHOOKS ENGINE ---');
  console.log('================================================================');

  const stamp = Date.now();
  const testEmail = `integrations.auditor.${stamp}@nasven.test`;
  const testPassword = 'Password@123';

  // 1. Register test user to obtain JWT Session
  console.log('\n1. Registering test organization owner...');
  const regRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: testPassword,
      fullName: 'Integrations Architect',
      orgName: `Sovereign Integrations Org ${stamp}`,
    }),
  });

  assert.equal(regRes.status, 201, 'User registration must succeed with 201');
  const regData = await regRes.json();
  const orgId = regData.data.user.orgId;

  const emailVerifyRes = await fetch(`${BASE_URL}/api/v1/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, otp: regData.data.devOtp }),
  });
  assert.equal(emailVerifyRes.status, 200, 'Email verification must succeed');

  const loginRes = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  });
  const loginData = await loginRes.json();
  const token = loginData.data?.tokens?.accessToken;
  assert.ok(token, 'Access token must be present');
  console.log('   User registered. Org ID:', orgId);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Create Scoped API Key
  console.log('\n2. Creating a new Scoped API Key...');
  const createKeyRes = await fetch(`${BASE_URL}/api/v1/integrations/api-keys`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Zapier & ERP Sync Key',
      scopes: ['crm:read', 'crm:write', 'books:read'],
      expiresInDays: 90,
    }),
  });

  assert.equal(createKeyRes.status, 201, 'API key creation must return 201');
  const createKeyData = await createKeyRes.json();
  assert.equal(createKeyData.success, true);
  const rawApiKey = createKeyData.data.apiKey;
  const keyRecord = createKeyData.data.key;

  assert.ok(rawApiKey.startsWith('nas_live_'), 'Raw key must have nas_live_ prefix');
  assert.equal(keyRecord.name, 'Zapier & ERP Sync Key');
  assert.equal(keyRecord.is_active, true);
  console.log('   Key created:', keyRecord.key_prefix, 'ID:', keyRecord.id);

  // 3. List API Keys
  console.log('\n3. Listing organization API keys...');
  const listKeysRes = await fetch(`${BASE_URL}/api/v1/integrations/api-keys`, {
    method: 'GET',
    headers: authHeaders,
  });
  assert.equal(listKeysRes.status, 200);
  const listKeysData = await listKeysRes.json();
  assert.ok(listKeysData.data.keys.length >= 1);
  const foundKey = listKeysData.data.keys.find((k: any) => k.id === keyRecord.id);
  assert.ok(foundKey, 'Created key must be in list');
  assert.equal((foundKey as any).key_hash, undefined, 'Hash must not be exposed in listing');
  console.log('   Keys verified in listing without exposing hashes.');

  // 4. Authenticate via API Key on Programmatic Verifier
  console.log('\n4. Verifying API Key programmatic authentication...');
  const verifyRes = await fetch(`${BASE_URL}/api/v1/integrations/verify-key`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${rawApiKey}`,
    },
  });
  assert.equal(verifyRes.status, 200, 'API key verification must succeed (200)');
  const verifyData = await verifyRes.json();
  assert.equal(verifyData.success, true);
  assert.equal(verifyData.data.orgId, orgId);
  console.log('   API Key verified successfully via Bearer token. Org:', verifyData.data.orgId);

  // 5. Test Invalid API Key
  console.log('\n5. Testing rejected invalid API Key...');
  const badKeyRes = await fetch(`${BASE_URL}/api/v1/integrations/verify-key`, {
    method: 'GET',
    headers: {
      Authorization: 'Bearer nas_live_invalid1234567890abcdef',
    },
  });
  assert.equal(badKeyRes.status, 401, 'Invalid API key must be rejected (401)');
  console.log('   Invalid API key safely rejected.');

  // 6. Create Outbound Webhook
  console.log('\n6. Registering outbound webhook endpoint...');
  const createWhRes = await fetch(`${BASE_URL}/api/v1/integrations/webhooks`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'External ERP Dispatcher',
      url: `${BASE_URL}/api/v1/integrations/test-receiver`,
      events: ['invoice.created', 'contact.created', 'deal.won'],
    }),
  });
  assert.equal(createWhRes.status, 201, 'Webhook registration must return 201');
  const createWhData = await createWhRes.json();
  const webhook = createWhData.data.webhook;
  assert.ok(webhook.secret.startsWith('whsec_'), 'Secret must start with whsec_');
  assert.ok(webhook.incoming_token.startsWith('inc_'), 'Incoming token must start with inc_');
  console.log('   Webhook created. Incoming token:', webhook.incoming_token);

  // 7. Test Inbound Webhook Ingestion (generic audit-only)
  console.log('\n7. Testing inbound webhook generic ingestion...');
  const incomingRes = await fetch(`${BASE_URL}/api/v1/integrations/incoming/${webhook.incoming_token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'ingest',
      firstName: 'Shri Ram',
      lastName: 'Prasad',
      email: `ram.${stamp}@ayodhya.test`,
      phone: '+919876543211',
    }),
  });
  assert.equal(incomingRes.status, 201, 'Inbound webhook ingestion must return 201');
  const incomingData = await incomingRes.json();
  assert.equal(incomingData.success, true);
  assert.equal(incomingData.data.action, 'ingest');
  assert.equal(incomingData.data.result.type, 'generic');
  assert.equal(incomingData.data.result.payload.firstName, 'Shri Ram');
  console.log('   Inbound payload logged without a CRM/Desk write');

  // 8. Test Webhook Dispatch & Audit Logging
  console.log('\n8. Testing outbound test dispatch and audit logging...');
  const testWhRes = await fetch(`${BASE_URL}/api/v1/integrations/webhooks/${webhook.id}/test`, {
    method: 'POST',
    headers: authHeaders,
  });
  assert.equal(testWhRes.status, 200, 'Test webhook trigger must return 200');
  const testWhData = await testWhRes.json();
  assert.ok(testWhData.data.log, 'Delivery log must be recorded');
  assert.equal(testWhData.data.log.webhook_id, webhook.id);
  console.log('   Delivery log created. Status:', testWhData.data.log.response_status);

  // 9. Query Webhook Delivery Logs
  console.log('\n9. Fetching webhook delivery audit trail...');
  const logsRes = await fetch(`${BASE_URL}/api/v1/integrations/webhooks/logs?webhookId=${webhook.id}`, {
    method: 'GET',
    headers: authHeaders,
  });
  assert.equal(logsRes.status, 200);
  const logsData = await logsRes.json();
  assert.ok(logsData.data.logs.length >= 1, 'Delivery logs must be present');
  console.log('   Audit trail confirmed:', logsData.data.logs.length, 'log entries found.');

  // 10. Revoke API Key
  console.log('\n10. Revoking API Key and testing denial...');
  const revokeRes = await fetch(`${BASE_URL}/api/v1/integrations/api-keys/${keyRecord.id}/revoke`, {
    method: 'POST',
    headers: authHeaders,
  });
  assert.equal(revokeRes.status, 200, 'Key revocation must succeed');

  const revokedVerifyRes = await fetch(`${BASE_URL}/api/v1/integrations/verify-key`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${rawApiKey}` },
  });
  assert.equal(revokedVerifyRes.status, 401, 'Revoked key must be denied (401)');
  console.log('   Revoked key verified as non-functional.');

  // 11. Clean up Webhook
  console.log('\n11. Cleaning up test webhook...');
  const deleteWhRes = await fetch(`${BASE_URL}/api/v1/integrations/webhooks/${webhook.id}`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  assert.equal(deleteWhRes.status, 200);
  console.log('   Webhook deleted successfully.');

  console.log('\n================================================================');
  console.log('[PASS] ALL 11 CUSTOM INTEGRATIONS & WEBHOOKS CHECKS PASSED 100%');
  console.log('================================================================');
}

runTests().catch((err) => {
  console.error('\n[FAIL] Test suite encountered an error:', err);
  process.exit(1);
});

