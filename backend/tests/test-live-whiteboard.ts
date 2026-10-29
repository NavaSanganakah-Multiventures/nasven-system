/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Comprehensive Automated Verification Test for LiveKit & Collaborative Whiteboard Endpoints
 */

import jwt from 'jsonwebtoken';
import { app } from '../services/core-api/src/index';
import { env } from '../services/core-api/src/core/config/env';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';

async function runTests() {
  console.log('================================================================');
  console.log('   NASVEN LMS: LIVEKIT WEBRTC & WHITEBOARD ENDPOINTS TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, msg: string) {
    if (condition) {
      console.log(`  [PASS] ${msg}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${msg}`);
      failed++;
    }
  }

  // 1. Generate Auth Tokens for Instructor & Student using CryptoEngine
  const instructorPayload = {
    userId: 'usr_acharya_108',
    orgId: 'org_nasven_gurukul',
    email: 'acharya@navasanganakah.com',
    role: 'OWNER',
  };
  const instructorToken = CryptoEngine.signAccessToken(instructorPayload);

  const studentPayload = {
    userId: 'usr_shishya_001',
    orgId: 'org_nasven_gurukul',
    email: 'shishya@nasven.com',
    role: 'STUDENT',
  };
  const studentToken = CryptoEngine.signAccessToken(studentPayload);

  let sessionId = '';

  // TEST 1: Create Live Session (Instructor)
  console.log('1. Testing Live Session Creation...');
  const createRes = await app.request('/api/v1/lms/live/sessions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${instructorToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: 'Vedic Mathematics & Whiteboard Demonstration',
      topicDescription: 'Live interactive class covering Vedic Sutras and collaborative whiteboard',
      instructorName: 'Acharya Pandit Dheerendra Tripathi',
      scheduledStart: new Date(Date.now() + 3600000).toISOString(),
      scheduledEnd: new Date(Date.now() + 7200000).toISOString(),
    }),
  });
  const createData = await createRes.json();
  assert(createRes.status === 201 && createData.success === true, 'Session created with HTTP 201');
  sessionId = createData.data?.session_id || '';
  assert(sessionId.startsWith('live_'), `Valid session ID generated: ${sessionId}`);

  // TEST 2: Fetch Session Details
  console.log('\n2. Testing Get Session Details...');
  const getRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${instructorToken}` },
  });
  const getData = await getRes.json();
  assert(getRes.status === 200 && getData.data.title.includes('Vedic Mathematics'), 'Session details fetched');

  // TEST 3: Generate LiveKit Token for Instructor
  console.log('\n3. Testing LiveKit Token Generation (Instructor)...');
  const instTokenRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/token`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${instructorToken}` },
  });
  const instTokenData = await instTokenRes.json();
  assert(instTokenRes.status === 200 && instTokenData.data.token, 'LiveKit token generated for instructor');
  assert(instTokenData.data.isInstructor === true, 'Instructor recognized with publish rights');
  assert(instTokenData.data.canPublish === true, 'canPublish is true for instructor');

  // Verify LiveKit token decoding
  const decodedToken: any = jwt.verify(instTokenData.data.token, env.LIVEKIT_API_SECRET);
  assert(decodedToken.video?.roomJoin === true, 'LiveKit roomJoin claim is true');
  assert(decodedToken.video?.canPublish === true, 'LiveKit video canPublish is true');

  // TEST 4: Generate LiveKit Token for Student
  console.log('\n4. Testing LiveKit Token Generation (Student)...');
  const studTokenRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/token`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${studentToken}` },
  });
  const studTokenData = await studTokenRes.json();
  assert(studTokenRes.status === 200, 'Student received LiveKit token');
  assert(studTokenData.data.isInstructor === false, 'Student correctly flagged as non-instructor');

  // TEST 5: Student Joins Session (Attendance)
  console.log('\n5. Testing Student Join & Attendance Recording...');
  const joinRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/join`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${studentToken}` },
  });
  const joinData = await joinRes.json();
  assert(joinRes.status === 200 && joinData.success === true, 'Attendance recorded successfully');

  // TEST 6: Student Raises Hand
  console.log('\n6. Testing Raise Hand in Live Class...');
  const handRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/raise-hand`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ isHandRaised: true }),
  });
  const handData = await handRes.json();
  assert(handRes.status === 200 && handData.data.is_hand_raised === true, 'Hand raised registered');

  // TEST 7: Get Initial Whiteboard State
  console.log('\n7. Testing Initial Whiteboard State...');
  const wbGetRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${instructorToken}` },
  });
  const wbGetData = await wbGetRes.json();
  assert(wbGetRes.status === 200 && wbGetData.success === true, 'Initial whiteboard state retrieved');
  assert(Array.isArray(wbGetData.data.whiteboardState.elements), 'Whiteboard elements is an array');

  // TEST 8: Instructor Writes/Saves Whiteboard Vector Strokes
  console.log('\n8. Testing Whiteboard Stroke Broadcast & Save (Instructor)...');
  const mockStrokes = [
    { id: 'stroke_1', tool: 'pen', color: '#FF5722', strokeWidth: 3, points: [[100, 150], [105, 155], [110, 160]] },
    { id: 'stroke_2', tool: 'text', text: 'ॐ श्री गुरुभ्यो नमः', x: 200, y: 300, fontSize: 24 },
  ];
  const wbSaveRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${instructorToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      elements: mockStrokes,
      isLocked: true,
    }),
  });
  const wbSaveData = await wbSaveRes.json();
  assert(wbSaveRes.status === 200 && wbSaveData.data.elementCount === 2, '2 Whiteboard strokes saved successfully');

  // TEST 9: Student Attempts to Write When Locked (Should be Forbidden 403)
  console.log('\n9. Testing Locked Whiteboard Student Security (Expected 403)...');
  const unauthorizedWrite = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ elements: [{ id: 'spam', type: 'line' }] }),
  });
  assert(unauthorizedWrite.status === 403, 'Unauthorized student draw rejected with HTTP 403 Forbidden');

  // TEST 10: Instructor Grants Draw Permission to Student
  console.log('\n10. Testing Instructor Granting Draw Permission to Student...');
  const grantRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard/grant-draw`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${instructorToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ studentId: 'usr_shishya_001', canDraw: true }),
  });
  const grantData = await grantRes.json();
  assert(grantRes.status === 200 && grantData.data.canDraw === true, 'Student granted draw permission');

  // TEST 11: Student Now Writes Successfully with Granted Permission
  console.log('\n11. Testing Student Drawing After Permission Granted...');
  const authorizedWrite = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      elements: [...mockStrokes, { id: 'stroke_student', tool: 'pen', color: '#4CAF50', points: [[50, 50]] }],
    }),
  });
  const authWriteData = await authorizedWrite.json();
  assert(authorizedWrite.status === 200 && authWriteData.data.elementCount === 3, 'Authorized student drew on board');

  // TEST 12: Clear Whiteboard (Instructor)
  console.log('\n12. Testing Clear Whiteboard...');
  const clearRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard/clear`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${instructorToken}` },
  });
  const clearData = await clearRes.json();
  assert(clearRes.status === 200 && clearData.data.cleared === true, 'Whiteboard cleared successfully');

  // TEST 13: End Live Session
  console.log('\n13. Testing End Live Session...');
  const endRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/end`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${instructorToken}` },
  });
  const endData = await endRes.json();
  assert(endRes.status === 200 && endData.data.status === 'completed', 'Live session status updated to completed');

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
