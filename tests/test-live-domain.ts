/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Live Domain Endpoint Verification Test against https://api.nasven.com
 */

const BASE_URL = 'https://api.nasven.com';

async function verifyLiveDomain() {
  console.log('================================================================');
  console.log(`   TESTING LIVE API GATEWAY: ${BASE_URL}`);
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  async function checkEndpoint(name: string, path: string, options: RequestInit = {}, expectedStatus = 200) {
    try {
      const url = `${BASE_URL}${path}`;
      const res = await fetch(url, options);
      let data: any = null;
      const text = await res.text();
      try { data = JSON.parse(text); } catch { data = text; }

      const isStatusMatch = res.status === expectedStatus;
      if (isStatusMatch) {
        console.log(`  [PASS] ${name} (HTTP ${res.status})`);
        passed++;
        return { success: true, status: res.status, data };
      } else {
        console.error(`  [FAIL] ${name} - Expected HTTP ${expectedStatus}, Got ${res.status}`);
        console.error(`         Response: ${text.slice(0, 150)}`);
        failed++;
        return { success: false, status: res.status, data };
      }
    } catch (err: any) {
      console.error(`  [ERROR] ${name}: ${err.message}`);
      failed++;
      return { success: false, status: 0, error: err.message };
    }
  }

  // 1. Health Check
  console.log('1. Checking System Health & PostgreSQL Status...');
  const health = await checkEndpoint('System Health Check', '/health', { method: 'GET' }, 200);
  if (health.data) {
    console.log(`         DB Engine: ${health.data?.database?.engine}`);
    console.log(`         DB Status: ${health.data?.database?.status}`);
    console.log(`         DB Mode:   ${health.data?.database?.mode}`);
    console.log(`         Latency:   ${health.data?.database?.latencyMs}ms`);
  }

  // 2. Root Gateway Info
  console.log('\n2. Checking Root Gateway Information...');
  await checkEndpoint('Root Gateway Info', '/', { method: 'GET' }, 200);

  // 3. Storage Public Zone (Unauthorized access to public file)
  console.log('\n3. Checking Dual-Zone Storage Public Route...');
  await checkEndpoint('Storage Public (Non-existent file -> 404)', '/api/v1/storage/public/file_test_not_found', { method: 'GET' }, 404);

  // 4. Auth Signup / Login
  console.log('\n4. Checking In-House Auth Endpoints...');
  const testEmail = `test_${Date.now()}@navasanganakah.com`;
  const signupRes = await checkEndpoint('Auth Signup', '/api/v1/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'NasvenPassword@2026',
      fullName: 'Nasven Live Test User',
      orgName: 'Nasven Test Gurukul',
    }),
  }, 201);

  let accessToken = '';
  if (signupRes.data?.data?.accessToken) {
    accessToken = signupRes.data.data.accessToken;
    console.log('         Access Token acquired via Signup');
  }

  // 5. Auth Login
  const loginRes = await checkEndpoint('Auth Login', '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'NasvenPassword@2026',
    }),
  }, 200);

  if (loginRes.data?.data?.accessToken) {
    accessToken = loginRes.data.data.accessToken;
  } else if (signupRes.data?.data?.accessToken) {
    accessToken = signupRes.data.data.accessToken;
  }

  // 6. Protected Endpoints (RBAC & Auth verification)
  if (accessToken) {
    console.log('\n5. Checking Authenticated LMS & Live Vedika Endpoints...');
    const authHeaders = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    // LMS Courses
    await checkEndpoint('LMS Courses List', '/api/v1/lms/courses', { headers: authHeaders }, 200);

    // LMS Live Sessions
    await checkEndpoint('LMS Live Sessions List', '/api/v1/lms/live/sessions', { headers: authHeaders }, 200);

    // Create Live Session
    const sessRes = await checkEndpoint('Create Live Session', '/api/v1/lms/live/sessions', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Nasven Live Production Test Class',
        instructorName: 'Acharya Pandit Dheerendra Tripathi',
        scheduledStart: new Date(Date.now() + 3600000).toISOString(),
        scheduledEnd: new Date(Date.now() + 7200000).toISOString(),
      }),
    }, 201);

    const sessionId = sessRes.data?.data?.session_id;
    if (sessionId) {
      // LiveKit Token
      await checkEndpoint('LiveKit Token Generation', `/api/v1/lms/live/sessions/${sessionId}/token`, {
        method: 'POST',
        headers: authHeaders,
      }, 200);

      // Whiteboard State
      await checkEndpoint('Get Whiteboard State', `/api/v1/lms/live/sessions/${sessionId}/whiteboard`, {
        method: 'GET',
        headers: authHeaders,
      }, 200);
    }
  }

  console.log('\n================================================================');
  console.log(`LIVE DOMAIN TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');
}

verifyLiveDomain().catch(console.error);
