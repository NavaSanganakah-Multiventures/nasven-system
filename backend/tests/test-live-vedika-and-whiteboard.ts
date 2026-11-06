/**
 * Integration Test: Live Vedika WebRTC, Sovereign Whiteboard & Scholar Register TC Suite
 * Verifies:
 * 1. Live Session creation and LiveKit WebRTC Token generation.
 * 2. Collaborative Vector Whiteboard state save and fetch.
 * 3. School ERP Scholar Register (दाखिल-खारिज पंजी) student enrollment.
 * 4. Transfer Certificate (TC) issuance with cryptographic verification hash.
 * 5. Public TC verification endpoint without authentication.
 */

import { app } from '../services/core-api/src/index';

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
  console.log('\n===== RUNNING LIVE VEDIKA, WHITEBOARD & SCHOLAR TC TEST SUITE =====\n');
  const stamp = Date.now();
  const email = `vedika.test.${stamp}@nasven.com`;
  const password = 'VedikaPassword@123';

  // 1. Register Gurukul / School Owner
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Acharya Vidyadhar',
      email,
      password,
      orgName: 'Aditya Gurukul Vidyapeeth',
    }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201 && regJson.success, 'Registration succeeded (201)');

  const token: string = regJson.data?.tokens?.accessToken;
  assert(Boolean(token), 'Access token received');

  const authHeader = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Create Live Vedika Session
  const sessRes = await app.request('/api/v1/lms/live/sessions', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      title: 'Surya Siddhanta Astronomical Computation',
      topicDescription: 'Mathematical modeling of ayanavamsha and planetary ephemeris.',
      instructorName: 'Acharya Vidyadhar',
      scheduledStart: '2026-12-01T10:00:00Z',
      scheduledEnd: '2026-12-01T12:00:00Z',
    }),
  });
  const sessJson = await sessRes.json();
  assert(sessRes.status === 201 && sessJson.success, 'Live Session created (201)');

  const sessionId = sessJson.data?.session_id;
  assert(Boolean(sessionId), 'Session ID generated');

  // 3. Generate LiveKit WebRTC Token (GET & POST)
  const tokenGetRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/token`, {
    method: 'GET',
    headers: authHeader,
  });
  const tokenGetJson = await tokenGetRes.json();
  assert(tokenGetRes.status === 200 && tokenGetJson.success, 'GET /sessions/:id/token returned 200 OK');
  assert(Boolean(tokenGetJson.data?.token), 'LiveKit JWT token returned');
  assert(tokenGetJson.data?.isInstructor === true, 'User recognized as Instructor');

  const tokenPostRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/token`, {
    method: 'POST',
    headers: authHeader,
  });
  const tokenPostJson = await tokenPostRes.json();
  assert(tokenPostRes.status === 200 && tokenPostJson.success, 'POST /sessions/:id/token returned 200 OK');

  // 4. Save Vector Whiteboard State
  const elements = [
    { id: 'el_1', tool: 'pen', color: '#f59e0b', width: 3, points: [{ x: 10, y: 10 }, { x: 50, y: 50 }] },
    { id: 'el_2', tool: 'circle', color: '#38bdf8', width: 2, x0: 100, y0: 100, x1: 200, y1: 200 },
  ];
  const saveWbRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'PUT',
    headers: authHeader,
    body: JSON.stringify({ elements }),
  });
  const saveWbJson = await saveWbRes.json();
  assert(saveWbRes.status === 200 && saveWbJson.success, 'PUT /sessions/:id/whiteboard returned 200 OK');
  assert(saveWbJson.data?.elementCount === 2, 'Vector elements count stored as 2');

  // 5. Get Vector Whiteboard State
  const getWbRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'GET',
    headers: authHeader,
  });
  const getWbJson = await getWbRes.json();
  assert(getWbRes.status === 200 && getWbJson.success, 'GET /sessions/:id/whiteboard returned 200 OK');
  assert(getWbJson.data?.whiteboardState?.elements?.length === 2, 'Retrieved 2 vector elements');

  // 6. Register Student in Scholar Register
  const scholarRes = await app.request('/api/v1/lms/school/scholars', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      firstName: 'Chinmaya',
      lastName: 'Shukla',
      fatherName: 'Pt. Rameshwar Shukla',
      motherName: 'Smt. Shanti Devi',
      dateOfBirth: '2010-08-15',
      admissionClass: 'कक्षा ९ (Class 9)',
      contactPhone: '+919876543211',
      samagraId: `SMG-${stamp}`,
      udisePenNumber: `UDISE-${stamp}`,
    }),
  });
  const scholarJson = await scholarRes.json();
  assert(scholarRes.status === 201 && scholarJson.success, 'Scholar registered in statutory register (201)');

  const scholarId = scholarJson.data?.scholar_id || scholarJson.data?.id;
  const scholarNumber = scholarJson.data?.scholar_number;
  assert(Boolean(scholarNumber), 'Scholar number auto-generated');

  // 7. List Scholars
  const listScholarsRes = await app.request('/api/v1/lms/school/scholars', {
    method: 'GET',
    headers: authHeader,
  });
  const listScholarsJson = await listScholarsRes.json();
  assert(listScholarsRes.status === 200 && listScholarsJson.success, 'GET /school/scholars returned 200 OK');
  assert(listScholarsJson.data?.scholars?.length >= 1, 'Found registered scholar in list');

  // 8. Issue Transfer Certificate (TC)
  const tcRes = await app.request('/api/v1/lms/school/tc', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      scholarId,
      reasonForLeaving: 'Parent relocation to Ujjain Gurukul',
      conductAndCharacter: 'Exemplary',
      isDuesCleared: true,
      lastClassStudied: 'कक्षा ९ (Class 9)',
      lastExamStatus: 'PASSED',
    }),
  });
  const tcJson = await tcRes.json();
  assert(tcRes.status === 201 && tcJson.success, 'Transfer Certificate issued (201)');

  const tcNumber = tcJson.data?.tc_number;
  const verHash = tcJson.data?.verification_hash;
  assert(Boolean(tcNumber), 'TC number generated');
  assert(Boolean(verHash), 'Cryptographic verification hash generated');

  // 9. Public TC Verification (Zero-Auth)
  const verifyRes = await app.request(`/api/v1/lms/school/tc/verify/${encodeURIComponent(tcNumber)}`, {
    method: 'GET',
  });
  const verifyJson = await verifyRes.json();
  assert(verifyRes.status === 200 && verifyJson.success && verifyJson.valid, 'Public TC verification succeeded (200 OK)');
  assert(verifyJson.data?.scholar_number === scholarNumber, 'Verified scholar number matches');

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

