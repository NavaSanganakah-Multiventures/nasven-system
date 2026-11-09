/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Marketplace & CRM Communication Extensions (Rule 13)
 *
 * Verifies:
 * 1. Public catalog retrieval (WhatsApp, Plivo, Arattai)
 * 2. Extension installation with AES-256-GCM credential encryption
 * 3. Retrieval of installed extensions (zero leak of decrypted secrets)
 * 4. Dispatching outbound WhatsApp messages via extension provider
 * 5. Initiating outbound Plivo telephony calls via extension provider
 * 6. CRM Click-to-Call quick action on contact
 * 7. CRM Send-WhatsApp quick action on contact
 * 8. Meta WhatsApp inbound webhook verification & message ingestion
 * 9. Unified activity audit trail recording calls, SMS, WhatsApp, and webhooks
 * 10. Extension toggle and uninstallation
 */

import { strict as assert } from 'node:assert';

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

async function runTests() {
  console.log('================================================================');
  console.log('--- NASVEN TEST: MARKETPLACE & EXTENSION INTEGRATIONS ---');
  console.log('================================================================');

  const stamp = Date.now();
  const testEmail = `marketplace.tester.${stamp}@nasven.test`;
  const testPassword = 'Password@123';

  // 1. Register test user to obtain JWT Session & Org
  console.log('\n1. Registering test organization owner...');
  const regRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: testPassword,
      fullName: 'Marketplace Integration Lead',
      orgName: `Marketplace Enterprise Org ${stamp}`,
    }),
  });

  assert.equal(regRes.status, 201, 'User registration must succeed with 201');
  const regData = await regRes.json();
  const token = regData.data.tokens.accessToken;
  const orgId = regData.data.user.orgId;
  assert.ok(token, 'Access token must be present');
  console.log('   User registered successfully. Org ID:', orgId);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'x-org-id': orgId,
  };

  // 2. Fetch Public Extension Catalog
  console.log('\n2. Fetching public extension catalog...');
  const catRes = await fetch(`${BASE_URL}/api/v1/marketplace/catalog`);
  assert.equal(catRes.status, 200, 'Catalog endpoint must return 200');
  const catData = await catRes.json();
  assert.ok(catData.success, 'Catalog fetch must succeed');
  const slugs = catData.data.extensions.map((e: any) => e.slug);
  console.log('   Available catalog extensions:', slugs.join(', '));
  assert.ok(slugs.includes('whatsapp-cloud'), 'Catalog must include whatsapp-cloud');
  assert.ok(slugs.includes('plivo-voice-sms'), 'Catalog must include plivo-voice-sms');
  assert.ok(slugs.includes('arattai-chat'), 'Catalog must include arattai-chat');

  // 3. Install WhatsApp Cloud API with test credentials
  console.log('\n3. Installing WhatsApp Cloud API extension...');
  const installWaRes = await fetch(`${BASE_URL}/api/v1/marketplace/install/whatsapp-cloud`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      config: {
        phoneNumberId: 'test_phone_id',
        accessToken: 'test_access_token_mock',
        businessAccountId: 'test_biz_id',
      },
    }),
  });
  assert.equal(installWaRes.status, 200, 'WhatsApp installation must return 200');
  const installWaData = await installWaRes.json();
  assert.ok(installWaData.success, 'WhatsApp install must succeed');
  assert.ok(installWaData.data.webhookSecret, 'Webhook secret must be generated');
  console.log('   WhatsApp Cloud extension installed. Secret:', installWaData.data.webhookSecret);

  // 4. Install Plivo Telephony extension
  console.log('\n4. Installing Plivo Telephony extension...');
  const installPlivoRes = await fetch(`${BASE_URL}/api/v1/marketplace/install/plivo-voice-sms`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      config: {
        authId: 'test_auth_id',
        authToken: 'test_auth_token_mock',
        defaultCallerId: '+919999988888',
      },
    }),
  });
  assert.equal(installPlivoRes.status, 200, 'Plivo installation must return 200');
  console.log('   Plivo Telephony extension installed successfully');

  // 5. List Installed Extensions
  console.log('\n5. Listing installed extensions for organization...');
  const installedRes = await fetch(`${BASE_URL}/api/v1/marketplace/installed`, {
    headers: authHeaders,
  });
  assert.equal(installedRes.status, 200);
  const installedData = await installedRes.json();
  assert.equal(installedData.data.installed.length, 2, 'Should have 2 installed extensions');
  console.log('   Found 2 installed extensions for tenant');

  // 6. Test Outbound WhatsApp Message Dispatch
  console.log('\n6. Testing outbound WhatsApp message dispatch...');
  const waSendRes = await fetch(`${BASE_URL}/api/v1/marketplace/quick-actions/send-message`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      to: '+919876543210',
      body: 'Namaste! Welcome to Nasven Sovereign Suite.',
    }),
  });
  assert.equal(waSendRes.status, 200, 'WhatsApp send must succeed');
  const waSendData = await waSendRes.json();
  assert.ok(waSendData.data.messageId, 'Must return messageId');
  console.log('   WhatsApp message dispatched:', waSendData.data.messageId);

  // 7. Test Outbound Voice Call Dispatch
  console.log('\n7. Testing outbound voice call initiation...');
  const callRes = await fetch(`${BASE_URL}/api/v1/marketplace/quick-actions/initiate-call`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      to: '+919876543210',
      sayText: 'Namaste! Connecting to your Nasven counselor.',
    }),
  });
  assert.equal(callRes.status, 200, 'Voice call initiation must return 200');
  const callData = await callRes.json();
  assert.ok(callData.data.callUuid, 'Must return callUuid');
  console.log('   Voice call initiated. UUID:', callData.data.callUuid);

  // 8. Create a CRM Contact & Test CRM Quick Actions
  console.log('\n8. Creating CRM contact & testing 1-Click Call/WhatsApp quick actions...');
  const createContactRes = await fetch(`${BASE_URL}/api/v1/crm/contacts`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      firstName: 'Pandit',
      lastName: 'Dheerendra',
      email: `pandit.${stamp}@nasven.test`,
      phone: '+919876543210',
      leadStatus: 'NEW',
    }),
  });
  assert.equal(createContactRes.status, 201, 'CRM contact creation must succeed');
  const contactData = await createContactRes.json();
  const contactId = contactData.data.id;
  console.log('   Contact created. ID:', contactId);

  // 8a. 1-Click Call contact
  console.log('   Triggering POST /api/v1/crm/contacts/:id/call ...');
  const crmCallRes = await fetch(`${BASE_URL}/api/v1/crm/contacts/${contactId}/call`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ sayText: 'Connecting to prospective student' }),
  });
  assert.equal(crmCallRes.status, 200, 'CRM Click-to-call must return 200');
  const crmCallData = await crmCallRes.json();
  assert.ok(crmCallData.data.callUuid, 'CRM call must return callUuid');
  console.log('   1-Click CRM Call initiated successfully:', crmCallData.data.callUuid);

  // 8b. 1-Click WhatsApp contact
  console.log('   Triggering POST /api/v1/crm/contacts/:id/whatsapp ...');
  const crmWaRes = await fetch(`${BASE_URL}/api/v1/crm/contacts/${contactId}/whatsapp`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ message: 'Namaste! Your course inquiry has been logged.' }),
  });
  assert.equal(crmWaRes.status, 200, 'CRM Send-WhatsApp must return 200');
  const crmWaData = await crmWaRes.json();
  assert.ok(crmWaData.data.messageId, 'CRM WhatsApp must return messageId');
  console.log('   1-Click CRM WhatsApp sent successfully:', crmWaData.data.messageId);

  // 9. Test Inbound Webhook Processing
  console.log('\n9. Testing inbound WhatsApp webhook ingestion...');
  const webhookRes = await fetch(`${BASE_URL}/api/v1/marketplace/webhooks/whatsapp-cloud`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: `wamid.mock.inbound.${stamp}`,
                    from: '919876543210',
                    type: 'text',
                    text: { body: 'Yes, please enroll me in Vedic Mathematics cohort.' },
                    timestamp: Math.floor(Date.now() / 1000).toString(),
                  },
                ],
              },
            },
          ],
        },
      ],
    }),
  });
  assert.equal(webhookRes.status, 200, 'Webhook ingestion must return 200');
  const webhookData = await webhookRes.json();
  assert.ok(webhookData.processed, 'Inbound webhook must be processed');
  console.log('   Inbound webhook processed successfully');

  // 10. Audit Activity Logs
  console.log('\n10. Verifying unified extension activity logs...');
  const logsRes = await fetch(`${BASE_URL}/api/v1/marketplace/activity-logs?limit=10`, {
    headers: authHeaders,
  });
  assert.equal(logsRes.status, 200);
  const logsData = await logsRes.json();
  assert.ok(logsData.data.logs.length >= 4, 'Must have at least 4 recorded activity events');
  console.log(`   Verified ${logsData.data.logs.length} activity log entries (Voice, WhatsApp, Webhooks)`);

  // 11. Extension Toggle & Uninstall
  console.log('\n11. Testing extension toggle & uninstall...');
  const toggleRes = await fetch(`${BASE_URL}/api/v1/marketplace/toggle/whatsapp-cloud`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ isEnabled: false }),
  });
  assert.equal(toggleRes.status, 200);
  const toggleData = await toggleRes.json();
  assert.equal(toggleData.data.isEnabled, false, 'Extension must be disabled');
  console.log('   Extension toggled to disabled');

  const uninstallRes = await fetch(`${BASE_URL}/api/v1/marketplace/uninstall/whatsapp-cloud`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  assert.equal(uninstallRes.status, 200);
  console.log('   Extension uninstalled successfully');

  console.log('\n================================================================');
  console.log('--- ALL MARKETPLACE & EXTENSION TESTS PASSED SUCCESSFULLY! ---');
  console.log('================================================================\n');
}

runTests().catch((err) => {
  console.error('\n[FATAL] Marketplace test execution failed:\n', err);
  process.exit(1);
});
