/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Comprehensive Live LMS Suite Endpoint Verification Test against https://api.nasven.com
 */

const BASE_URL = 'https://api.nasven.com';

async function testLiveLms() {
  console.log('================================================================');
  console.log(`   TESTING LMS SUITE ON PRODUCTION GATEWAY: ${BASE_URL}`);
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  async function check(name: string, path: string, options: RequestInit = {}, expectedStatuses: number[] = [200]) {
    try {
      const url = `${BASE_URL}${path}`;
      const res = await fetch(url, options);
      const text = await res.text();
      let data: any = null;
      try { data = JSON.parse(text); } catch { data = text; }

      if (expectedStatuses.includes(res.status)) {
        console.log(`  [PASS] ${name} (HTTP ${res.status})`);
        passed++;
        return { ok: true, status: res.status, data };
      } else {
        console.error(`  [FAIL] ${name} - Expected ${expectedStatuses.join('/')}, Got ${res.status}`);
        console.error(`         Response: ${typeof text === 'string' ? text.slice(0, 160) : JSON.stringify(data).slice(0, 160)}`);
        failed++;
        return { ok: false, status: res.status, data };
      }
    } catch (err: any) {
      console.error(`  [ERROR] ${name}: ${err.message}`);
      failed++;
      return { ok: false, status: 0, error: err.message };
    }
  }

  // 1. Authenticate to get valid Bearer token
  console.log('1. Authenticating on live gateway...');
  const testEmail = `acharya_lms_${Date.now()}@navasanganakah.com`;
  const signupRes = await fetch(`${BASE_URL}/api/v1/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'NasvenPassword@2026',
      fullName: 'Acharya Pandit Dheerendra Tripathi',
      orgName: 'Nasven Central Gurukul',
    }),
  });

  const signupData = await signupRes.json();
  let token = signupData?.data?.tokens?.accessToken || signupData?.data?.accessToken || '';

  if (!token) {
    const loginRes = await fetch(`${BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'NasvenPassword@2026' }),
    });
    const loginData = await loginRes.json();
    token = loginData?.data?.tokens?.accessToken || loginData?.data?.accessToken || '';
  }

  if (!token) {
    console.error('Fatal: Failed to acquire authentication token from api.nasven.com');
    process.exit(1);
  }
  console.log('  [PASS] Live JWT Authentication Token acquired.\n');

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // 2. Student Profile
  console.log('2. Testing Student & Guru Profiles...');
  await check('Get Student Profile', '/api/v1/lms/student/profile', { headers }, [200]);
  await check('Upsert Student Profile', '/api/v1/lms/student/profile', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      fullName: 'Acharya Pandit Dheerendra Tripathi',
      preferredLanguage: 'sa',
      targetGoal: 'Vedic Knowledge & Technology Mastery',
    }),
  }, [200, 201]);

  // 3. Courses & Curriculum
  console.log('\n3. Testing Courses & Curriculum Management...');
  await check('List Courses', '/api/v1/lms/courses', { headers }, [200]);

  const courseRes = await check('Create Course', '/api/v1/lms/courses', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      title: 'Vedic Mathematics & Computational Algorithms',
      description: 'Comprehensive study of 16 Vedic Sutras applied to modern binary computation',
      category: 'VEDIC_SCIENCE',
      difficulty: 'INTERMEDIATE',
      estimatedHours: 40,
    }),
  }, [201, 200]);

  const courseId = courseRes.data?.data?.course_id || courseRes.data?.data?.id;

  if (courseId) {
    await check('Get Course Detail', `/api/v1/lms/courses/${courseId}`, { headers }, [200]);

    // Create Module
    await check('Create Curriculum Module', `/api/v1/lms/courses/${courseId}/modules`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: 'Sutra 1: Ekadhikena Purvena',
        description: 'One more than the previous one - squaring & division algorithms',
        orderIndex: 1,
      }),
    }, [201, 200]);

    // Enroll in Course
    await check('Enroll in Course', `/api/v1/lms/courses/${courseId}/enroll`, {
      method: 'POST',
      headers,
    }, [200, 201]);

    await check('List Student Enrollments', '/api/v1/lms/student/enrollments', { headers }, [200]);
  }

  // 4. Gamification (Gyan XP & Leaderboard)
  console.log('\n4. Testing Gamification & Tapasya Engine...');
  await check('Get Gamification Profile', '/api/v1/lms/gamification/profile', { headers }, [200]);
  await check('Get Organization Leaderboard', '/api/v1/lms/gamification/leaderboard', { headers }, [200]);
  await check('Award Gyan XP Points', '/api/v1/lms/gamification/award', {
    method: 'POST',
    headers,
    body: JSON.stringify({ points: 50, reason: 'LIVE_CLASS_ATTENDANCE' }),
  }, [200]);

  // 5. Live Vedika & LiveKit WebRTC
  console.log('\n5. Testing Live Vedika Classrooms & LiveKit Token...');
  await check('List Live Sessions', '/api/v1/lms/live/sessions', { headers }, [200]);

  const sessionRes = await check('Create Live Classroom Session', '/api/v1/lms/live/sessions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      title: 'Live Shastra Shastrarth & Whiteboard Workshop',
      instructorName: 'Acharya Pandit Dheerendra Tripathi',
      scheduledStart: new Date(Date.now() + 1800000).toISOString(),
      scheduledEnd: new Date(Date.now() + 5400000).toISOString(),
    }),
  }, [201, 200]);

  const sessionId = sessionRes.data?.data?.session_id;

  if (sessionId) {
    await check('Get Live Session Details', `/api/v1/lms/live/sessions/${sessionId}`, { headers }, [200]);
    await check('Generate LiveKit WebRTC Access Token', `/api/v1/lms/live/sessions/${sessionId}/token`, {
      method: 'POST',
      headers,
    }, [200]);

    await check('Join Live Session Attendance', `/api/v1/lms/live/sessions/${sessionId}/join`, {
      method: 'POST',
      headers,
    }, [200]);

    // 6. Collaborative Vector Whiteboard
    console.log('\n6. Testing Collaborative Vector Whiteboard Engine...');
    await check('Get Initial Whiteboard State', `/api/v1/lms/live/sessions/${sessionId}/whiteboard`, { headers }, [200]);

    await check('Save Vector Whiteboard Elements', `/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        elements: [
          { type: 'path', color: '#FF5722', strokeWidth: 3, points: [[50, 80], [60, 95]] },
          { type: 'text', text: 'सत्यमेव जयते नानृतम्', x: 100, y: 150 },
        ],
        isLocked: true,
      }),
    }, [200]);

    await check('Clear Whiteboard', `/api/v1/lms/live/sessions/${sessionId}/whiteboard/clear`, {
      method: 'POST',
      headers,
    }, [200]);

    await check('End Live Session', `/api/v1/lms/live/sessions/${sessionId}/end`, {
      method: 'POST',
      headers,
    }, [200]);
  }

  // 7. Doubts, Notes & Quizzes
  console.log('\n7. Testing Doubts Q&A, Notes & Quizzes...');
  await check('List Doubts Forum', '/api/v1/lms/doubts', { headers }, [200]);
  await check('Create Doubt Question', '/api/v1/lms/doubts', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      title: 'Doubt regarding binary representation of Vedic sutra',
      description: 'How does Nikhilam Navatashcaramam Dashatah optimize division by 99?',
    }),
  }, [201, 200]);

  await check('List Student Notes', '/api/v1/lms/notes', { headers }, [200]);
  await check('Create Student Note', '/api/v1/lms/notes', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      title: 'Revision Notes: Vedic Algorithms',
      contentMarkdown: '# Key Principles\n- Speed\n- Mental calculation\n- Error-checking',
    }),
  }, [201, 200]);

  await check('List Quizzes', '/api/v1/lms/quizzes', { headers }, [200]);

  console.log('\n================================================================');
  console.log(`LMS LIVE TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');
}

testLiveLms().catch(console.error);
