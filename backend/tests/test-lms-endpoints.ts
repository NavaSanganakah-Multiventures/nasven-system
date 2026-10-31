/**
 * Integration Test: Complete LMS endpoint audit (/api/v1/lms/*)
 * Runs against a live Core API (127.0.0.1:3000) with a real database.
 * Covers marketplace, courses, school ERP, student, gamification, live,
 * doubts, quizzes, notes, learning-path + RBAC (403) checks.
 */
export {};

const BASE = 'http://127.0.0.1:3000/api/v1';

let passed = 0;
let failed = 0;
const info: string[] = [];

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

async function req(
  path: string,
  options: { method?: string; token?: string; body?: any } = {}
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function runLmsSuite() {
  console.log('\n=========== LMS ENDPOINT SUITE ===========\n');
  const stamp = Date.now();
  const email = `lms.audit.${stamp}@nasven.com`;
  const pass = 'AuditPass@12345';

  const adminLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'dheetantra@nasven.com', password: 'Nasven@2026Secure' },
  });
  const aToken = adminLogin.json?.data?.tokens?.accessToken;

  const reg = await req('/auth/student/register', {
    method: 'POST',
    body: { email, password: pass, fullName: 'एलएमएस ऑडिट साधक' },
  });
  const sLogin = await req('/auth/login', { method: 'POST', body: { email, password: pass } });
  const sToken = sLogin.json?.data?.tokens?.accessToken;
  const sUserId = sLogin.json?.data?.user?.id;
  assert(Boolean(aToken) && Boolean(sToken), 'Bootstrap: admin + student tokens');

  // ---------- Marketplace & Courses ----------
  const mkt = await req('/lms/marketplace', { token: sToken });
  assert(mkt.status === 200 && mkt.json.success, 'GET /lms/marketplace → 200');
  const courseId = mkt.json?.data?.courses?.[0]?.course_id || mkt.json?.data?.courses?.[0]?.id;

  const courses = await req('/lms/courses', { token: sToken });
  assert(courses.status === 200 && courses.json.success, 'GET /lms/courses → 200');

  if (courseId) {
    const detail = await req(`/lms/courses/${courseId}`, { token: sToken });
    assert(detail.status === 200 && detail.json.success, 'GET /lms/courses/:id → 200');
  }

  const myCourses = await req('/lms/student/my-courses', { token: sToken });
  assert(myCourses.status === 200 && myCourses.json.success, 'GET /lms/student/my-courses → 200');

  if (courseId) {
    const enroll = await req(`/lms/courses/${courseId}/enroll`, { method: 'POST', token: sToken });
    assert([200, 201].includes(enroll.status) && enroll.json.success, 'POST /lms/courses/:id/enroll');

    const enrollments = await req('/lms/student/enrollments', { token: sToken });
    assert(enrollments.status === 200 && enrollments.json.success, 'GET /lms/student/enrollments → 200');
  }

  // ---------- Student profile & progress ----------
  const prof = await req('/lms/student/profile', { token: sToken });
  assert(prof.status === 200 && prof.json.success, 'GET /lms/student/profile → 200');

  const upProf = await req('/lms/student/profile', {
    method: 'POST',
    token: sToken,
    body: { name: 'ऑडिट साधक', title: 'साधक' },
  });
  assert(upProf.status === 200 && upProf.json.success, 'POST /lms/student/profile → 200');

  if (courseId) {
    const prog = await req('/lms/student/progress', {
      method: 'POST',
      token: sToken,
      body: { courseId, moduleId: 'mod-audit', lessonId: 'les-audit', progressPercent: 20 },
    });
    console.log(`[INFO] POST /lms/student/progress → ${prog.status} ${prog.json?.success ? 'success' : prog.json?.error?.message || ''}`);
  }

  // ---------- Gamification ----------
  const gam = await req('/lms/gamification/profile', { token: sToken });
  assert(gam.status === 200 && gam.json.success, 'GET /lms/gamification/profile → 200');

  const board = await req('/lms/gamification/leaderboard', { token: sToken });
  assert(board.status === 200 && board.json.success, 'GET /lms/gamification/leaderboard → 200');

  // ---------- Live sessions ----------
  const live = await req('/lms/live/sessions', { token: sToken });
  assert(live.status === 200 && live.json.success, 'GET /lms/live/sessions → 200');

  const liveCreate = await req('/lms/live/sessions', {
    method: 'POST',
    token: aToken,
    body: {
      title: 'ऑडिट लाइव सत्र',
      instructorName: 'आचार्य ऑडिट',
      scheduledStart: new Date(Date.now() + 3600000).toISOString(),
      scheduledEnd: new Date(Date.now() + 7200000).toISOString(),
    },
  });
  const sessionId = liveCreate.json?.data?.session_id || liveCreate.json?.data?.id;
  assert([200, 201].includes(liveCreate.status) && Boolean(sessionId), 'POST /lms/live/sessions (admin) → 201');

  if (sessionId) {
    const sDetail = await req(`/lms/live/sessions/${sessionId}`, { token: sToken });
    assert(sDetail.status === 200 && sDetail.json.success, 'GET /lms/live/sessions/:id → 200');

    const join = await req(`/lms/live/sessions/${sessionId}/join`, { method: 'POST', token: sToken });
    console.log(`[INFO] POST /lms/live/sessions/:id/join → ${join.status} ${join.json?.success ? 'success' : join.json?.error?.message || ''}`);

    const tokenGen = await req(`/lms/live/sessions/${sessionId}/token`, { method: 'POST', token: sToken });
    console.log(`[INFO] POST /lms/live/sessions/:id/token → ${tokenGen.status} ${tokenGen.json?.success ? 'success' : tokenGen.json?.error?.message || ''}`);

    const wb = await req(`/lms/live/sessions/${sessionId}/whiteboard`, { token: sToken });
    assert(wb.status === 200 && wb.json.success, 'GET /lms/live/sessions/:id/whiteboard → 200');

    const wbSave = await req(`/lms/live/sessions/${sessionId}/whiteboard`, {
      method: 'PUT',
      token: sToken,
      body: { elements: '[]' },
    });
    console.log(`[INFO] PUT whiteboard → ${wbSave.status} ${wbSave.json?.success ? 'success' : wbSave.json?.error?.message || ''}`);

    const endSession = await req(`/lms/live/sessions/${sessionId}/end`, { method: 'POST', token: aToken });
    assert(endSession.status === 200 && endSession.json.success, 'POST /lms/live/sessions/:id/end (admin) → 200');
  }

  // ---------- Doubts ----------
  const doubts = await req('/lms/doubts', { token: sToken });
  assert(doubts.status === 200 && doubts.json.success, 'GET /lms/doubts → 200');

  const createDoubt = await req('/lms/doubts', {
    method: 'POST',
    token: sToken,
    body: { title: 'ऑडिट शंका', description: 'क्या यह एंडपॉइंट कार्य करता है?' },
  });
  const doubtId = createDoubt.json?.data?.doubt_id || createDoubt.json?.data?.id;
  assert([200, 201].includes(createDoubt.status) && Boolean(doubtId), 'POST /lms/doubts → 201');

  if (doubtId) {
    const dDetail = await req(`/lms/doubts/${doubtId}`, { token: sToken });
    assert(dDetail.status === 200 && dDetail.json.success, 'GET /lms/doubts/:id → 200');

    const answer = await req(`/lms/doubts/${doubtId}/answers`, {
      method: 'POST',
      token: aToken,
      body: { answerText: 'हाँ, कार्य करता है।' },
    });
    console.log(`[INFO] POST /lms/doubts/:id/answers → ${answer.status} ${answer.json?.success ? 'success' : answer.json?.error?.message || ''}`);
  }

  // ---------- Quizzes ----------
  const quizzes = await req('/lms/quizzes', { token: sToken });
  assert(quizzes.status === 200 && quizzes.json.success, 'GET /lms/quizzes → 200');

  const quizCreate = await req('/lms/quizzes', {
    method: 'POST',
    token: aToken,
    body: {
      title: 'ऑडिट क्विज़',
      questions: [
        {
          questionText: 'प्रश्न?',
          questionType: 'single_choice',
          options: ['अ', 'ब'],
          correctOptionIds: [0],
        },
      ],
    },
  });
  const quizId = quizCreate.json?.data?.quiz_id || quizCreate.json?.data?.id;
  assert([200, 201].includes(quizCreate.status) && Boolean(quizId), 'POST /lms/quizzes (admin) → 201');

  if (quizId) {
    const attempt = await req(`/lms/quizzes/${quizId}/attempt`, {
      method: 'POST',
      token: sToken,
      body: { answers: [0] },
    });
    console.log(`[INFO] POST /lms/quizzes/:id/attempt → ${attempt.status} ${attempt.json?.success ? 'success' : attempt.json?.error?.message || ''}`);
  }

  // ---------- Notes & learning path ----------
  const notes = await req('/lms/notes', { token: sToken });
  assert(notes.status === 200 && notes.json.success, 'GET /lms/notes → 200');

  const noteCreate = await req('/lms/notes', {
    method: 'POST',
    token: sToken,
    body: { title: 'ऑडिट टिप्पणी', contentMarkdown: 'परीक्षण' },
  });
  const noteId = noteCreate.json?.data?.note_id || noteCreate.json?.data?.id;
  assert([200, 201].includes(noteCreate.status) && Boolean(noteId), 'POST /lms/notes → 201');

  if (noteId) {
    const noteDel = await req(`/lms/notes/${noteId}`, { method: 'DELETE', token: sToken });
    assert(noteDel.status === 200 && noteDel.json.success, 'DELETE /lms/notes/:id → 200');
  }

  const lpath = await req('/lms/learning-path', { token: sToken });
  assert(lpath.status === 200 && lpath.json.success, 'GET /lms/learning-path → 200');

  // ---------- School ERP (admin + RBAC) ----------
  const batchCreate = await req('/lms/school/batches', {
    method: 'POST',
    token: aToken,
    body: { name: 'ऑडिट कक्षा', gradeLevel: '10', academicYear: '2026-27' },
  });
  const batchId = batchCreate.json?.data?.batch_id || batchCreate.json?.data?.id;
  assert([200, 201].includes(batchCreate.status) && Boolean(batchId), 'POST /lms/school/batches (admin) → 201');

  const batches = await req('/lms/school/batches', { token: aToken });
  assert(batches.status === 200 && batches.json.success, 'GET /lms/school/batches (admin) → 200');

  const studentBatches = await req('/lms/school/batches', { token: sToken });
  assert(studentBatches.status === 403, 'GET /lms/school/batches as STUDENT → 403 (RBAC)');

  const announcements = await req('/lms/school/announcements', { token: sToken });
  assert(announcements.status === 200 && announcements.json.success, 'GET /lms/school/announcements (student) → 200');

  const annCreate = await req('/lms/school/announcements', {
    method: 'POST',
    token: aToken,
    body: { title: 'ऑडिट घोषणा', content: 'परीक्षण' },
  });
  console.log(`[INFO] POST /lms/school/announcements (admin) → ${annCreate.status} ${annCreate.json?.success ? 'success' : annCreate.json?.error?.message || ''}`);

  const timetable = await req('/lms/school/timetable', { token: sToken });
  assert(timetable.status === 200 && timetable.json.success, 'GET /lms/school/timetable → 200');

  // ---------- Public TC verification (no auth) ----------
  const pubVerify = await req('/lms/school/tc/verify/TC-NONEXISTENT');
  console.log(`[INFO] GET /lms/school/tc/verify/:n (public) → ${pubVerify.status} (404 expected for unknown TC)`);

  // ---------- Cleanup ----------
  const delStudent = await req(`/auth/users/${sUserId}`, { method: 'DELETE', token: aToken });
  assert(delStudent.status === 200 && delStudent.json.success, 'Cleanup: delete audit student');
  info.forEach((i) => console.log(i));
}

runLmsSuite()
  .then(() => {
    console.log(`\n=== LMS SUITE: ${passed} passed, ${failed} failed ===`);
    process.exit(failed === 0 ? 0 : 1);
  })
  .catch((err) => {
    console.error('Fatal:', err);
    process.exit(1);
  });