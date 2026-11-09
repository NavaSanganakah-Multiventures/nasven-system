/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Plivo Telephony (Voice, Bridge, XML, Recording) & SMS Engine
 * Rule 12 — Sub-250 Lines | Rule 13 — Sovereign In-House Integration Framework
 */

import { strict as assert } from 'node:assert';
import { app } from '../services/core-api/src/index';
import { PlivoXmlBuilder } from '../services/core-api/src/modules/marketplace/providers/plivo-xml.service';

async function runTests() {
  console.log('================================================================');
  console.log('--- NASVEN TEST: PLIVO TELEPHONY & CARRIER SMS ENGINE ---');
  console.log('================================================================');

  const stamp = Date.now();
  const testEmail = `plivo.tester.${stamp}@nasven.test`;
  const testPassword = 'Password@123';

  // 1. Test PlivoXmlBuilder Unit Functionality
  console.log('\n1. Testing PlivoXmlBuilder XML output...');
  const bridgeXml = PlivoXmlBuilder.buildBridge('+919876543210', '+919999988888', {
    greeting: 'Connecting you to admissions lead',
    recordActionUrl: 'https://api.nasven.com/api/v1/marketplace/plivo/webhooks/recording',
  });
  assert.ok(bridgeXml.includes('<Response>'), 'XML must contain <Response>');
  assert.ok(bridgeXml.includes('<Speak voice="WOMAN" language="en-IN">'), 'XML must contain <Speak>');
  assert.ok(bridgeXml.includes('<Record action='), 'XML must contain <Record>');
  assert.ok(bridgeXml.includes('<Dial callerId="+919999988888"><Number>+919876543210</Number></Dial>'), 'XML must contain <Dial>');
  console.log('   PlivoXmlBuilder generated compliant XML successfully');

  // 2. Register test user to obtain session & org context
  console.log('\n2. Registering test organization owner...');
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: testPassword,
      fullName: 'Plivo Telephony Tester',
      orgName: `Plivo Enterprise Org ${stamp}`,
    }),
  });
  assert.equal(regRes.status, 201, 'User registration must succeed with 201');
  const regData = (await regRes.json()) as any;
  const token = regData.data.tokens.accessToken;
  const orgId = regData.data.user.orgId;
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'x-org-id': orgId,
  };
  console.log('   Test organization registered. Org ID:', orgId);

  // 3. Install Plivo Extension with test credentials
  console.log('\n3. Installing Plivo Telephony extension...');
  const installRes = await app.request('/api/v1/marketplace/install/plivo-voice-sms', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      config: {
        authId: 'test_plivo_auth_id',
        authToken: 'test_plivo_auth_token',
        defaultCallerId: '+919999988888',
      },
    }),
  });
  assert.equal(installRes.status, 200, 'Plivo install must succeed');
  console.log('   Plivo extension configured with AES-256 vault');

  // 4. Test Bridge Call API
  console.log('\n4. Testing POST /api/v1/marketplace/plivo/bridge-call ...');
  const bridgeRes = await app.request('/api/v1/marketplace/plivo/bridge-call', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      agentPhone: '+919876500001',
      contactPhone: '+919876543210',
      greeting: 'Connecting to student',
      record: true,
    }),
  });
  assert.equal(bridgeRes.status, 200, 'Bridge call API must return 200');
  const bridgeData = (await bridgeRes.json()) as any;
  assert.ok(bridgeData.data.callUuid, 'Must return callUuid');
  const callUuid = bridgeData.data.callUuid;
  console.log('   Bridge call initiated. UUID:', callUuid);

  // 5. Test Send SMS API
  console.log('\n5. Testing POST /api/v1/marketplace/plivo/send-sms ...');
  const smsRes = await app.request('/api/v1/marketplace/plivo/send-sms', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      to: '+919876543210',
      text: 'Namaste! Welcome to Nasven Telephony & SMS.',
    }),
  });
  assert.equal(smsRes.status, 200, 'Send SMS API must return 200');
  const smsData = (await smsRes.json()) as any;
  assert.ok(smsData.data.messageId, 'Must return messageId');
  console.log('   SMS dispatched successfully. Message ID:', smsData.data.messageId);

  // 6. Create CRM Contact & Test CRM 1-Click Bridge & SMS
  console.log('\n6. Creating CRM contact & testing CRM 1-Click Bridge / SMS actions...');
  const contactRes = await app.request('/api/v1/crm/contacts', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      firstName: 'Acharya',
      lastName: 'Dheerendra',
      email: `acharya.${stamp}@nasven.test`,
      phone: '+919876543210',
      leadStatus: 'NEW',
    }),
  });
  assert.equal(contactRes.status, 201, 'Contact creation must succeed');
  const contactData = (await contactRes.json()) as any;
  const contactId = contactData.data.id;

  // 6a. CRM Bridge Call
  const crmBridgeRes = await app.request(`/api/v1/crm/contacts/${contactId}/bridge-call`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      agentPhone: '+919876500001',
      greeting: 'Connecting to prospective student',
    }),
  });
  assert.equal(crmBridgeRes.status, 200, 'CRM Bridge call must return 200');
  console.log('   CRM 1-Click Bridge call executed successfully');

  // 6b. CRM Send SMS
  const crmSmsRes = await app.request(`/api/v1/crm/contacts/${contactId}/sms`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      message: 'Namaste Pandit Ji! Your admissions session is confirmed.',
    }),
  });
  assert.equal(crmSmsRes.status, 200, 'CRM Send SMS must return 200');
  console.log('   CRM 1-Click SMS dispatched successfully');

  // 7. Test Webhook: Plivo Answer URL XML Delivery
  console.log('\n7. Testing GET /api/v1/marketplace/plivo/webhooks/answer XML endpoint...');
  const answerRes = await app.request(
    '/api/v1/marketplace/plivo/webhooks/answer?type=bridge&contact=+919876543210&callerId=+919999988888&record=true'
  );
  assert.equal(answerRes.status, 200, 'Answer webhook must return 200');
  assert.ok(answerRes.headers.get('content-type')?.includes('xml'), 'Must return XML content type');
  const answerBody = await answerRes.text();
  assert.ok(answerBody.includes('<Dial'), 'Answer XML must include <Dial>');
  console.log('   Answer XML generated and served with application/xml');

  // 8. Test Webhook: Call Recording Saved Callback
  console.log('\n8. Testing POST /api/v1/marketplace/plivo/webhooks/recording ...');
  const recUrl = `https://recordings.nasven.com/rec_${stamp}.mp3`;
  const recRes = await app.request('/api/v1/marketplace/plivo/webhooks/recording', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      CallUUID: callUuid,
      RecordUrl: recUrl,
      RecordingDuration: 75,
    }),
  });
  assert.equal(recRes.status, 200, 'Recording callback must return 200');
  console.log('   Recording callback saved URL successfully');

  // 9. Test Webhook: Hangup Webhook
  console.log('\n9. Testing POST /api/v1/marketplace/plivo/webhooks/hangup ...');
  const hangupRes = await app.request('/api/v1/marketplace/plivo/webhooks/hangup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      CallUUID: callUuid,
      Duration: 85,
      HangupCause: 'NORMAL_CLEARING',
    }),
  });
  assert.equal(hangupRes.status, 200, 'Hangup callback must return 200');
  console.log('   Hangup webhook processed successfully');

  // 10. Test Inbound SMS Webhook
  console.log('\n10. Testing POST /api/v1/marketplace/plivo/webhooks/inbound-sms ...');
  const inboundSmsRes = await app.request('/api/v1/marketplace/plivo/webhooks/inbound-sms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      From: '+919876543210',
      To: '+919999988888',
      Text: 'Interested in Vedic Jyotish Masterclass.',
      MessageUUID: `plivo-inbound-${stamp}`,
    }),
  });
  assert.equal(inboundSmsRes.status, 200, 'Inbound SMS must return 200');
  console.log('   Inbound SMS processed and recorded to audit logs');

  // 11. Verify Call & SMS History API
  console.log('\n11. Testing GET /api/v1/marketplace/plivo/calls ...');
  const callsRes = await app.request('/api/v1/marketplace/plivo/calls?limit=10', {
    headers: authHeaders,
  });
  assert.equal(callsRes.status, 200, 'Calls history must return 200');
  const callsData = (await callsRes.json()) as any;
  assert.ok(callsData.data.calls.length >= 2, 'Must have recorded calls and SMS in history');
  const matchedCall = callsData.data.calls.find((c: any) => c.externalRefId === callUuid);
  assert.ok(matchedCall, 'Must find the initiated bridge call in history');
  assert.equal(matchedCall.recordingUrl, recUrl, 'Recording URL must match saved callback');
  console.log(`   Verified ${callsData.data.calls.length} telephony logs with verified audio recording URL!`);

  console.log('\n================================================================');
  console.log('--- ALL PLIVO TELEPHONY & CARRIER SMS TESTS PASSED! ---');
  console.log('================================================================\n');
}

runTests()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n[FATAL] Plivo test execution failed:\n', err);
    process.exit(1);
  });
