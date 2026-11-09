/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: LMS Live Classroom & WebRTC Whiteboard Test Suite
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
  console.log('\n===== RUNNING LMS LIVE CLASSROOM & WEBRTC SUITE =====\n');
  const stamp = Date.now();

  // 1. Register Instructor (Acharya)
  const instructorRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Acharya Live Test',
      email: `acharya.live.${stamp}@nasven.com`,
      password: 'AcharyaPass@123',
      orgName: `Gurukul Vedic Live ${stamp}`,
    }),
  });
  assert(instructorRes.status === 201, 'Instructor registration returns 201');
  const instructorData = (await instructorRes.json()).data;
  const instructorToken = instructorData.accessToken || instructorData.tokens?.accessToken;

  // 2. Register Student
  const studentRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Shishya Live Test',
      email: `shishya.live.${stamp}@nasven.com`,
      password: 'ShishyaPass@123',
      orgName: `Gurukul Student Org ${stamp}`,
    }),
  });
  assert(studentRes.status === 201, 'Student registration returns 201');
  const studentData = (await studentRes.json()).data;
  const studentToken = studentData.accessToken || studentData.tokens?.accessToken;

  // 3. Create Live Classroom Session
  const createSessRes = await app.request('/api/v1/lms/live/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${instructorToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: 'Surya Siddhanta Astronomical Live Vedika',
      instructorName: 'Acharya Live Test',
      scheduledStart: new Date().toISOString(),
      scheduledEnd: new Date(Date.now() + 3600000).toISOString(),
      topicDescription: 'Precession of Equinoxes & Computational Siddhantas',
      isChatEnabled: true,
      isInteractiveDoubtAllowed: true,
    }),
  });
  assert(createSessRes.status === 201, 'Create live session returns 201');
  const session = (await createSessRes.json()).data;
  const sessionId = session.session_id;
  assert(Boolean(sessionId), 'Session ID generated');

  // 4. Generate LiveKit WebRTC Access Token
  const tokenRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/token`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${instructorToken}` },
  });
  assert(tokenRes.status === 200, 'Generate LiveKit token returns 200');
  const tokenData = (await tokenRes.json()).data;
  assert(Boolean(tokenData?.token), 'LiveKit JWT token issued');
  assert(tokenData?.isInstructor === true, 'Token confirms instructor role');
  assert(tokenData?.roomName === session.webrtc_room_id, 'Room name matches session');

  // 5. Join Live Session
  const joinRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/join`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(joinRes.status === 200, 'Student joins live session (200)');

  // 6. Raise Hand in Live Session
  const raiseHandRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/raise-hand`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ isHandRaised: true }),
  });
  assert(raiseHandRes.status === 200, 'Student raises hand in session (200)');

  // 7. List Session Attendees & Hand-Raise Queue
  const attendeesRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/attendees`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${instructorToken}` },
  });
  assert(attendeesRes.status === 200, 'List session attendees returns 200');
  const attendeesData = (await attendeesRes.json()).data;
  assert(attendeesData.total >= 1, 'Attendees list has at least 1 attendee');
  assert(attendeesData.handRaisedCount >= 1, 'Hand raise count is at least 1');

  // 8. Collaborative Whiteboard Operations
  const wbGetRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${instructorToken}` },
  });
  assert(wbGetRes.status === 200, 'Get whiteboard state returns 200');

  const wbSaveRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${instructorToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      elements: [
        { tool: 'pen', color: '#f59e0b', width: 3, points: [{ x: 10, y: 10 }, { x: 50, y: 50 }] },
      ],
      isLocked: true,
    }),
  });
  assert(wbSaveRes.status === 200, 'Instructor saves vector whiteboard elements (200)');

  // 9. End Live Session
  const endRes = await app.request(`/api/v1/lms/live/sessions/${sessionId}/end`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${instructorToken}` },
  });
  assert(endRes.status === 200, 'End live session returns 200');

  console.log(`\n================================================================`);
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('[FATAL TEST ERROR]:', err);
  process.exit(1);
});
