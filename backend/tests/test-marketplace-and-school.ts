/**
 * Integration Test: LMS Marketplace + School Management ERP Engine
 * Multi-Organization Privacy & Public Marketplace Verification
 */
export {};

const BASE_URL = 'http://127.0.0.1:3000/api/v1';

async function runTest() {
  console.log('\n================================================================');
  console.log('--- NASVEN LMS MARKETPLACE & SCHOOL ERP INTEGRATION SUITE ---');
  console.log('================================================================\n');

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

  // 1. Primary Institution Admin Login (Org 1)
  console.log('1. Primary Admin Login (Org 1)...');
  const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dheetantra@nasven.com', password: 'Nasven@2026Secure' }),
  });
  const adminData = await adminLoginRes.json();
  assert(adminData.success && adminData.data.tokens.accessToken, 'Org 1 Admin logged in');
  const adminToken = adminData.data.tokens.accessToken;
  const org1Id = adminData.data.user.orgId;

  // 2. Global Student Registration (Independent, no org required)
  console.log('\n2. Global Student Self-Registration...');
  const studentEmail = `student_${Date.now()}@gurukul.test`;
  const studentRegRes = await fetch(`${BASE_URL}/auth/student/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: studentEmail,
      password: 'StudentPass#2026',
      fullName: 'Aarav Sharma',
      phone: `+91${Math.floor(6000000000 + Math.random() * 3000000000)}`,
    }),
  });
  const studentData = await studentRegRes.json();
  assert(studentData.success && studentData.data.user.role === 'STUDENT', 'Student registered independently with role STUDENT');
  const studentToken = studentData.data.tokens.accessToken;
  const studentId = studentData.data.user.id;

  // 3. Second Institution Registration (Org 2 - St. Xavier / Varanasi Gurukul)
  console.log('\n3. Provisioning Org 2 (Independent Institution)...');
  const org2AdminEmail = `principal_${Date.now()}@varanasi-univ.edu`;
  const org2SignupRes = await fetch(`${BASE_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: org2AdminEmail,
      password: 'Org2Password#2026',
      fullName: 'Prof. Ramakant Dwivedi',
      orgName: 'Varanasi Sanskrit Vishwavidyalaya',
    }),
  });
  const org2Data = await org2SignupRes.json();
  assert(org2Data.success && org2Data.data.user.orgId, 'Org 2 provisioned successfully');
  const org2Token = org2Data.data.tokens.accessToken;
  const org2Id = org2Data.data.user.orgId;

  // 4. Org 2 creates a PRIVATE course (restricted to Org 2 only)
  console.log('\n4. Org 2 creates PRIVATE Course...');
  const org2PrivateRes = await fetch(`${BASE_URL}/lms/courses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${org2Token}` },
    body: JSON.stringify({
      title: 'Secret Manuscripts & Manuscripts Digitization',
      description: 'Confidential research course for Varanasi faculty & scholars only',
      visibility: 'PRIVATE',
      isPublished: true,
      isFree: true,
    }),
  });
  const org2PrivateData = await org2PrivateRes.json();
  assert(org2PrivateData.success && org2PrivateData.data.course_id, 'Org 2 Private course created');
  const org2PrivateCourseId = org2PrivateData.data.course_id;

  // 5. Org 2 creates a PUBLIC course (available on global marketplace)
  console.log('\n5. Org 2 creates PUBLIC Course...');
  const org2PublicRes = await fetch(`${BASE_URL}/lms/courses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${org2Token}` },
    body: JSON.stringify({
      title: 'Vedic Computational Grammar & Panini AST',
      description: 'Public foundational course open for all global learners',
      visibility: 'PUBLIC',
      isPublished: true,
      price: 1499,
      discountPrice: 799,
      currency: 'INR',
      isFree: false,
    }),
  });
  const org2PublicData = await org2PublicRes.json();
  assert(org2PublicData.success && org2PublicData.data.course_id, 'Org 2 Public course created');
  const org2PublicCourseId = org2PublicData.data.course_id;

  // 6. Marketplace Discovery & Cross-Org Isolation
  console.log('\n6. Marketplace Discovery & Privacy Isolation...');
  // 6a. New SaaS policy: PENDING orgs are hidden from the public marketplace
  const preVerifyRes = await fetch(`${BASE_URL}/lms/marketplace?search=Panini`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const preVerifyData = await preVerifyRes.json();
  assert(
    preVerifyData.success && !preVerifyData.data.courses.some((c: any) => c.course_id === org2PublicCourseId),
    'PENDING org course is hidden from marketplace until verification'
  );

  // 6b. Superadmin verification lifecycle unlocks the marketplace
  console.log('\n6b. Superadmin verification lifecycle...');
  const pendingRes = await fetch(`${BASE_URL}/system/tenants/pending`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const pendingData = await pendingRes.json();
  assert(
    pendingData.success && pendingData.data.tenants.some((t: any) => t.id === org2Id),
    'Org 2 appears in the superadmin PENDING verification queue'
  );
  const verifyRes = await fetch(`${BASE_URL}/system/tenants/${org2Id}/verify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const verifyData = await verifyRes.json();
  assert(verifyData.success, 'Superadmin verifies Org 2 (VERIFIED)');

  const marketplaceRes = await fetch(`${BASE_URL}/lms/marketplace?search=Panini`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const marketplaceData = await marketplaceRes.json();
  assert(
    marketplaceData.success && marketplaceData.data.courses.some((c: any) => c.course_id === org2PublicCourseId),
    'Global Marketplace lists PUBLIC course from Org 2'
  );
  assert(
    !marketplaceData.data.courses.some((c: any) => c.course_id === org2PrivateCourseId),
    'Global Marketplace strictly excludes PRIVATE course'
  );

  // 7. External Student Access Control on Private Course (Must be 403 Forbidden)
  console.log('\n7. Cross-Org Private Course Access Protection...');
  const studentPrivateAccessRes = await fetch(`${BASE_URL}/lms/courses/${org2PrivateCourseId}`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(studentPrivateAccessRes.status === 403, 'External student blocked from Org 2 private course (HTTP 403 Forbidden)');

  const org2AdminAccessRes = await fetch(`${BASE_URL}/lms/courses/${org2PrivateCourseId}`, {
    headers: { Authorization: `Bearer ${org2Token}` },
  });
  assert(org2AdminAccessRes.status === 200, 'Org 2 admin can access own private course (HTTP 200 OK)');

  // 8. Cross-Org Purchasing: Student purchases Org 2 Public Course
  console.log('\n8. Cross-Org Course Purchasing & Enrollment...');
  const purchaseRes = await fetch(`${BASE_URL}/lms/courses/${org2PublicCourseId}/purchase`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ paymentMethod: 'UPI' }),
  });
  const purchaseData = await purchaseRes.json();
  assert(purchaseData.success, 'Student successfully purchased Org 2 public course');

  // 9. Unified "My Courses" Dashboard Across All Organizations
  console.log('\n9. Unified Multi-Org "My Courses" Dashboard...');
  const myCoursesRes = await fetch(`${BASE_URL}/lms/student/my-courses`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const myCoursesData = await myCoursesRes.json();
  assert(
    myCoursesData.success && myCoursesData.data.courses.some((c: any) => c.course_id === org2PublicCourseId),
    'Unified "My Courses" dashboard shows course enrolled from external Org 2'
  );

  // 10. School Management ERP: Batches
  console.log('\n10. School Management: Batches & Student Assignment...');
  const batchRes = await fetch(`${BASE_URL}/lms/school/batches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      name: 'Class 10 - Maharshi Panini Section',
      gradeLevel: '10',
      academicYear: '2026-27',
      roomNumber: 'Room 101',
      classTeacherName: 'Acharya Ji',
      capacity: 40,
    }),
  });
  const batchData = await batchRes.json();
  assert(batchData.success && batchData.data.batchId, 'Class Batch created');
  const batchId = batchData.data.batchId;

  // 11. Enroll Student into Batch with Roll & Admission Numbers
  const enrollBatchRes = await fetch(`${BASE_URL}/lms/school/batches/${batchId}/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      studentId: studentId,
      rollNumber: '10-A-01',
      admissionNumber: 'ADM-2026-001',
      guardianName: 'Ramesh Sharma',
      guardianPhone: '+919876500000',
    }),
  });
  const enrollBatchData = await enrollBatchRes.json();
  assert(enrollBatchData.success, 'Student assigned to Batch with Roll Number and Guardian Info');

  // 12. School Management: Daily Attendance Marking
  console.log('\n11. School Management: Daily Attendance Marking...');
  const attRes = await fetch(`${BASE_URL}/lms/school/attendance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      batchId: batchId,
      studentId: studentId,
      date: '2026-10-29',
      status: 'PRESENT',
      remarks: 'Present on time for morning assembly',
    }),
  });
  const attData = await attRes.json();
  assert(attData.success, 'Daily attendance recorded for student');

  const myAttRes = await fetch(`${BASE_URL}/lms/school/attendance/my`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const myAttData = await myAttRes.json();
  assert(myAttData.success && myAttData.data.totalRecords >= 1, 'Student can view attendance history & percentage');

  // 13. School Management: Timetable & Period Scheduling
  console.log('\n12. School Management: Timetable & Scheduling...');
  const ttRes = await fetch(`${BASE_URL}/lms/school/timetable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      batchId: batchId,
      subjectName: 'Sanskrit Grammar & NLP',
      teacherName: 'Acharya Pandit Dheerendra Tripathi',
      dayOfWeek: 'MONDAY',
      periodNumber: 1,
      startTime: '09:00',
      endTime: '09:45',
      roomNumber: 'Gurukul Hall 1',
    }),
  });
  const ttData = await ttRes.json();
  assert(ttData.success && ttData.data.slotId, 'Timetable slot created');

  const listTtRes = await fetch(`${BASE_URL}/lms/school/timetable?batchId=${batchId}`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const listTtData = await listTtRes.json();
  assert(listTtData.success && listTtData.data.slots.length >= 1, 'Timetable schedule retrieved for batch');

  // 14. School Management: Exam Grades & Report Cards
  console.log('\n13. School Management: Exam Grades & Report Cards...');
  const gradeRes = await fetch(`${BASE_URL}/lms/school/grades`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      batchId: batchId,
      studentId: studentId,
      examName: 'Mid-Term Evaluation 2026',
      subjectName: 'Sanskrit Grammar & NLP',
      marksObtained: 98.5,
      maxMarks: 100,
      gradeLetter: 'A+',
      remarks: 'Exemplary dedication and philosophical rigor',
    }),
  });
  const gradeData = await gradeRes.json();
  assert(gradeData.success && gradeData.data.gradeId, 'Exam grade entered');

  const reportCardRes = await fetch(`${BASE_URL}/lms/school/grades/my`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const reportCardData = await reportCardRes.json();
  assert(
    reportCardData.success && reportCardData.data.grades.length >= 1,
    'Student report card retrieved with exam grades'
  );

  // 15. School Notice Board Announcements
  console.log('\n14. School Notice Board Announcements...');
  const noticeRes = await fetch(`${BASE_URL}/lms/school/announcements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      title: 'Annual Gurukul Vidya Mahotsav 2026',
      content: 'All students are invited to present their research projects in the auditorium.',
      targetBatchId: batchId,
      priority: 'HIGH',
    }),
  });
  const noticeData = await noticeRes.json();
  assert(noticeData.success && noticeData.data.announcementId, 'Notice board announcement posted');

  const listNoticeRes = await fetch(`${BASE_URL}/lms/school/announcements`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const listNoticeData = await listNoticeRes.json();
  assert(
    listNoticeData.success && listNoticeData.data.announcements.length >= 1,
    'Student received school announcements on notice board'
  );

  console.log('\n================================================================');
  console.log(`FINAL RESULT: TOTAL PASSED: ${passed} | TOTAL FAILED: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTest().catch((err) => {
  console.error('Test Suite encountered an error:', err);
  process.exit(1);
});
