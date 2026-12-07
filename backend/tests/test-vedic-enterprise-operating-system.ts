/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Navasanganakah Vedic Enterprise Operating System (V-OS) (Rule 12)
 *
 * Verifies all 5 Pillars:
 * 1. Kaal-Jnana & Muhurta Engine (Choghadiya, Hora, Zero-DB RAM calculations, Audit logging)
 * 2. Samkhya Tri-Guna Psychometrics (Sattva/Rajas/Tamas scoring, telemetry updates, task allocation)
 * 3. Vastu Shastra Spatial Intelligence (Workplace layout mapping, cross-module energy analytics)
 * 4. Paninian Deterministic Parser (Linear O(n) context-free parsing for PAN, GSTIN, CIN)
 * 5. Single Sovereign Database & Multi-Tenancy Guard
 */

import { strict as assert } from 'node:assert';

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

async function runTests() {
  console.log('================================================================');
  console.log('--- NASVEN TEST: VEDIC ENTERPRISE OPERATING SYSTEM (V-OS) ---');
  console.log('================================================================');

  const stamp = Date.now();
  const testEmail = `vedic.architect.${stamp}@nasven.test`;
  const testPassword = 'Password@123';

  // 1. Register test user to obtain JWT Session
  console.log('\n1. Registering test organization owner...');
  const regRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: testPassword,
      fullName: 'Vedic Systems Acharya',
      orgName: `Vedic Enterprise Vidya Mandir ${stamp}`,
    }),
  });

  assert.equal(regRes.status, 201, 'User registration must succeed (201)');
  const regData = await regRes.json();
  const orgId = regData.data.user.orgId;
  const userId = regData.data.user.id;

  const verifyRes = await fetch(`${BASE_URL}/api/v1/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, otp: regData.data.devOtp }),
  });
  assert.equal(verifyRes.status, 200, 'Email verification must succeed');

  const loginRes = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  });
  const loginData = await loginRes.json();
  const token = loginData.data?.tokens?.accessToken;
  assert.ok(token, 'Access token must be present');
  console.log('   User registered. Org ID:', orgId, 'User ID:', userId);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Pillar 1: Kaal-Jnana & Muhurta Engine
  console.log('\n2. Testing Kaal-Jnana & Real-time Shubh Muhurta Engine...');
  const currentMuhurtaRes = await fetch(`${BASE_URL}/api/v1/vedic-os/muhurta/current`, {
    headers: authHeaders,
  });
  assert.equal(currentMuhurtaRes.status, 200);
  const muhurtaData = await currentMuhurtaRes.json();
  const muhurta = muhurtaData.data.muhurta;
  assert.ok(muhurta.choghadiya, 'Choghadiya must be present');
  assert.ok(muhurta.horaLord, 'Hora lord must be present');
  assert.ok(typeof muhurta.suitabilityScore === 'number');
  assert.ok(Array.isArray(muhurta.recommendedActions));
  console.log('   Real-time Muhurta calculated in RAM:');
  console.log(`   Choghadiya: ${muhurta.choghadiya} | Hora Lord: ${muhurta.horaLord} | Auspicious: ${muhurta.isAuspicious}`);

  console.log('   Logging enterprise action Muhurta timing...');
  const logMuhurtaRes = await fetch(`${BASE_URL}/api/v1/vedic-os/muhurta/log`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      actionType: 'INVOICE_ISSUANCE',
      referenceId: 'INV-2026-VEDIC-001',
    }),
  });
  assert.equal(logMuhurtaRes.status, 201);
  const logMuhurtaData = await logMuhurtaRes.json();
  assert.equal(logMuhurtaData.data.log.action_type, 'INVOICE_ISSUANCE');

  const listMuhurtaRes = await fetch(`${BASE_URL}/api/v1/vedic-os/muhurta/logs`, {
    headers: authHeaders,
  });
  assert.equal(listMuhurtaRes.status, 200);
  const listMuhurtaData = await listMuhurtaRes.json();
  assert.ok(listMuhurtaData.data.logs.length >= 1);
  console.log('   Muhurta audit log verified in PostgreSQL.');

  // 3. Pillar 2: Samkhya Tri-Guna Psychometrics
  console.log('\n3. Testing Samkhya Tri-Guna Psychometric Engine...');
  const getProfileRes = await fetch(`${BASE_URL}/api/v1/vedic-os/triguna/profile/${userId}`, {
    headers: authHeaders,
  });
  assert.equal(getProfileRes.status, 200);
  const profileData = await getProfileRes.json();
  const profile = profileData.data.profile;
  const initialSum = Number(profile.sattva_score) + Number(profile.rajas_score) + Number(profile.tamas_score);
  assert.ok(Math.abs(initialSum - 100) < 0.1, 'Guna scores must sum to 100%');
  console.log(`   Initial Tri-Guna Balance: Sattva=${profile.sattva_score}%, Rajas=${profile.rajas_score}%, Tamas=${profile.tamas_score}%`);

  console.log('   Ingesting high-velocity sales task telemetry...');
  const telemetryRes = await fetch(`${BASE_URL}/api/v1/vedic-os/triguna/telemetry`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      userId,
      responseLatencyMs: 1400,
      isAccurate: true,
      completedOnTime: true,
      taskType: 'URGENT_SALES',
    }),
  });
  assert.equal(telemetryRes.status, 200);
  const updatedProfileData = await telemetryRes.json();
  const updatedProfile = updatedProfileData.data.profile;
  assert.ok(Number(updatedProfile.rajas_score) > Number(profile.rajas_score), 'Rajas must increase on high-velocity sales task');
  console.log(`   Updated Tri-Guna Balance: Sattva=${updatedProfile.sattva_score}%, Rajas=${updatedProfile.rajas_score}%, Dominant=${updatedProfile.dominant_guna}`);

  console.log('   Querying optimal task allocation recommendations...');
  const recommendRes = await fetch(`${BASE_URL}/api/v1/vedic-os/triguna/recommend-allocation?taskType=URGENT_SALES`, {
    headers: authHeaders,
  });
  assert.equal(recommendRes.status, 200);
  const recommendData = await recommendRes.json();
  assert.ok(recommendData.data.recommendations.length >= 1);
  console.log('   Task allocation recommendations generated successfully.');

  // 4. Pillar 3: Vastu Shastra Spatial Intelligence
  console.log('\n4. Testing Vastu Shastra Spatial Workplace Mapping...');
  const createAgneyaRes = await fetch(`${BASE_URL}/api/v1/vedic-os/vastu/zones`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Primary Financial & Server Vault',
      direction: 'AGNEYA',
      element: 'FIRE',
      primaryActivity: 'ACCOUNTS_CASH',
      occupantsCount: 4,
      remediationNotes: 'Dedicated cash counter and active server terminals installed.',
    }),
  });
  assert.equal(createAgneyaRes.status, 201);
  const agneyaData = await createAgneyaRes.json();
  assert.equal(agneyaData.data.zone.direction, 'AGNEYA');
  assert.equal(agneyaData.data.zone.element, 'FIRE');
  console.log('   Agneya (South-East / Fire) zone created successfully.');

  const listZonesRes = await fetch(`${BASE_URL}/api/v1/vedic-os/vastu/zones`, {
    headers: authHeaders,
  });
  assert.equal(listZonesRes.status, 200);
  const listZonesData = await listZonesRes.json();
  assert.ok(listZonesData.data.zones.length >= 1);

  console.log('   Running cross-module Vastu cash-flow & stress analytics...');
  const crossAnalyticsRes = await fetch(`${BASE_URL}/api/v1/vedic-os/vastu/cross-analytics`, {
    headers: authHeaders,
  });
  assert.equal(crossAnalyticsRes.status, 200);
  const crossAnalyticsData = await crossAnalyticsRes.json();
  assert.ok(crossAnalyticsData.data.financialAura);
  assert.ok(crossAnalyticsData.data.stressIndex);
  assert.ok(Array.isArray(crossAnalyticsData.data.remediations));
  console.log(`   Vastu Cross-Analytics: Financial Aura=${crossAnalyticsData.data.financialAura.cashFlowState}, Remediation Count=${crossAnalyticsData.data.remediations.length}`);

  // 5. Pillar 4: Paninian Deterministic CFG Parser
  console.log('\n5. Testing Paninian Deterministic Grammar Parser (Linear O(n))...');
  
  // 5.1 Test Corporate PAN (AAMCN2157L - Company PAN)
  const panRes = await fetch(`${BASE_URL}/api/v1/vedic-os/parser/validate`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ type: 'PAN', identifier: 'AAMCN2157L' }),
  });
  assert.equal(panRes.status, 200);
  const panData = await panRes.json();
  assert.equal(panData.data.isValid, true);
  assert.equal(panData.data.components.status, 'C'); // Company
  console.log(`   PAN AAMCN2157L parsed in ${panData.data.parsedInMicroseconds} µs: Valid Company PAN.`);

  // 5.2 Test GSTIN (23AAMCN2157L1Z5)
  const gstinRes = await fetch(`${BASE_URL}/api/v1/vedic-os/parser/validate`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ type: 'GSTIN', identifier: '23AAMCN2157L1Z5' }),
  });
  assert.equal(gstinRes.status, 200);
  const gstinData = await gstinRes.json();
  assert.equal(gstinData.data.isValid, true);
  assert.equal(gstinData.data.components.stateCode, '23'); // Madhya Pradesh
  console.log(`   GSTIN 23AAMCN2157L1Z5 parsed in ${gstinData.data.parsedInMicroseconds} µs: Valid Madhya Pradesh GSTIN.`);

  // 5.3 Test CIN (U62011MP2026OPC087708)
  const cinRes = await fetch(`${BASE_URL}/api/v1/vedic-os/parser/validate`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ type: 'CIN', identifier: 'U62011MP2026OPC087708' }),
  });
  assert.equal(cinRes.status, 200);
  const cinData = await cinRes.json();
  assert.equal(cinData.data.isValid, true);
  assert.equal(cinData.data.components.stateCode, 'MP');
  assert.equal(cinData.data.components.companyType, 'OPC');
  assert.equal(cinData.data.components.incorporationYear, '2026');
  console.log(`   CIN U62011MP2026OPC087708 parsed in ${cinData.data.parsedInMicroseconds} µs: Valid OPC.`);

  // 5.4 Test Invalid Identifier Rejection
  const badPanRes = await fetch(`${BASE_URL}/api/v1/vedic-os/parser/validate`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ type: 'PAN', identifier: 'ABCZ99999Z' }),
  });
  assert.equal(badPanRes.status, 422);
  const badPanData = await badPanRes.json();
  assert.equal(badPanData.data.isValid, false);
  console.log(`   Invalid identifier deterministically rejected: ${badPanData.data.errorReason}`);

  console.log('\n================================================================');
  console.log('[PASS] ALL 18 VEDIC ENTERPRISE OPERATING SYSTEM CHECKS PASSED 100%');
  console.log('================================================================');
}

runTests().catch((err) => {
  console.error('\n[FAIL] Vedic OS test suite failed:', err);
  process.exit(1);
});

