/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Module OPC Compliance Test Suite (In-Memory Mock Store — Rule 20)
 * Verifies:
 * 1. GET /api/v1/yagya/services returns clean content without medical/miracle claims.
 * 2. GET /api/v1/yagya/testimonials returns reflections without miracle/cure promises.
 * 3. POST /api/v1/yagya/donations returns HTTP 410 Gone (DONATIONS_DISABLED_UNDER_OPC).
 * 4. POST /api/v1/yagya/sankalp succeeds with clean digital default purpose.
 */

import { app } from '../services/core-api/src/index';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${label}`);
    passed++;
  } else {
    console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

const FORBIDDEN_CLAIMS = /(असाध्य रोग|गंभीर व्याधि|अकाल मृत्यु|चमत्कार|डॉक्टरों के आश्चर्य|ऋण[- ]?मुक्ति|अप्रत्याशित लाभ|मुकदमे)/;

async function run() {
  console.log('\n===== RUNNING YAGYA OPC COMPLIANCE TEST SUITE =====\n');

  const servicesRes = await app.request('/api/v1/yagya/services');
  const servicesJson = await servicesRes.json();
  assert(servicesRes.status === 200 && servicesJson.success, 'GET /services returned 200 OK');
  assert(Array.isArray(servicesJson.data) && servicesJson.data.length === 8, 'Returned 8 canonical services');
  const serviceText = JSON.stringify(servicesJson.data);
  assert(!FORBIDDEN_CLAIMS.test(serviceText), 'Service catalog contains zero forbidden miracle/cure claims');

  const testRes = await app.request('/api/v1/yagya/testimonials');
  const testJson = await testRes.json();
  assert(testRes.status === 200 && testJson.success, 'GET /testimonials returned 200 OK');
  assert(!FORBIDDEN_CLAIMS.test(JSON.stringify(testJson.data)), 'Testimonials contain zero forbidden miracle/cure claims');

  const donationRes = await app.request('/api/v1/yagya/donations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ donorName: 'Test Donor', amount: 501, sevaType: 'Test Seva' }),
  });
  const donationJson = await donationRes.json();
  assert(donationRes.status === 410 && donationJson.error?.code === 'DONATIONS_DISABLED_UNDER_OPC', 'POST /donations returns 410 Gone');

  const sankalpRes = await app.request('/api/v1/yagya/sankalp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'शोधार्थी साधक',
      parentName: 'श्री विद्याधर',
      gotra: 'भारद्वाज',
      yagyaId: 'agnihotra',
      sankalpDate: '2026-12-10',
      phone: '+919669509950',
    }),
  });
  const sankalpJson = await sankalpRes.json();
  assert(sankalpRes.status === 201 && sankalpJson.success, 'POST /sankalp registered cleanly (201)');
  assert(
    typeof sankalpJson.data?.purpose === 'string' && !/आरोग्य/.test(sankalpJson.data.purpose),
    `Clean default purpose set: ${sankalpJson.data?.purpose}`
  );

  console.log(`\nTOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
