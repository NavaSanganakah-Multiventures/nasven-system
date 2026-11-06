/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Organization-Scoped Roles, Business Auto-Provisioning & Institutional Limits
 *
 * Verifies:
 * 1. Single Universal User Identity with distinct organization-scoped roles.
 * 2. User as STUDENT in School Org cannot access Books ledger (403 Role STUDENT not permitted).
 * 3. 1-Click Business Org Provisioning (POST /api/v1/auth/ensure-business-org) grants OWNER role in private business.
 * 4. Books ledger and invoice creation succeed in private business org with 200/201.
 * 5. Statutory Single Regular School Enrollment Limit (Default ON) prevents concurrent formal school admission.
 * 6. Institutional policy customization allows schools/coaching to adjust limits.
 * 7. Multi-org switching between School (STUDENT) and Business (OWNER) works seamlessly.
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
  console.log('\n===== RUNNING ORG-SCOPED ROLES & INSTITUTIONAL LIMITS TEST SUITE =====\n');
  const stamp = Date.now();
  const studentEmail = `student.business.${stamp}@nasven.com`;
  const schoolAdminEmail = `school.admin.${stamp}@nasven.com`;
  const password = 'UniversalPassword@123';

  // 1. Create a School Organization (School Org A)
  console.log('--- 1. Setting up School Org A & Student Enrollment ---');
  const schoolARes = await app.request('/api/v1/auth/register-org', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `Aditya Gurukul ${stamp}`,
      orgType: 'GURUKUL',
      ownerEmail: schoolAdminEmail,
      ownerName: 'Acharya Guruji',
      ownerPassword: password,
    }),
  });
  const schoolAJson = await schoolARes.json();
  assert((schoolARes.status === 200 || schoolARes.status === 201) && schoolAJson.success, 'School Org A created');
  const schoolAOrgId = schoolAJson.data?.organization?.orgId;
  const schoolAdminToken = schoolAJson.data?.tokens?.accessToken;

  // 2. Register Student in School Org A
  const studentRegRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Vidhyarthi Rahul',
      email: studentEmail,
      password,
    }),
  });
  const studentRegJson = await studentRegRes.json();
  assert(studentRegRes.status === 201 && studentRegJson.success, 'Student registered successfully (201)');
  const studentUserId = studentRegJson.data?.user?.id;

  // Enroll student as STUDENT in School Org A
  const addStudentRes = await app.request('/api/v1/auth/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${schoolAdminToken}`,
    },
    body: JSON.stringify({
      email: studentEmail,
      fullName: 'Vidhyarthi Rahul',
      role: 'STUDENT',
    }),
  });
  const addStudentJson = await addStudentRes.json();
  assert(addStudentRes.status === 201 && addStudentJson.success, 'Student added as STUDENT in School Org A (201)');

  // 3. Student switches active org to School Org A
  const studentLoginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: studentEmail, password }),
  });
  const studentLoginJson = await studentLoginRes.json();
  let studentToken = studentLoginJson.data?.tokens?.accessToken;

  const switchSchoolRes = await app.request('/api/v1/auth/switch-org', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({ orgId: schoolAOrgId }),
  });
  const switchSchoolJson = await switchSchoolRes.json();
  studentToken = switchSchoolJson.data?.accessToken;
  assert(switchSchoolJson.data?.role === 'STUDENT', 'Student active role in School Org A confirmed as STUDENT');

  // 4. Student tries to access Books customer ledger with School Org token -> MUST BE FORBIDDEN (403)
  console.log('\n--- 2. Verifying Role Enforcement in Books & CRM ---');
  const ledgerForbiddenRes = await app.request('/api/v1/books/customers', {
    method: 'GET',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const ledgerForbiddenJson = await ledgerForbiddenRes.json();
  assert(
    ledgerForbiddenRes.status === 403 && ledgerForbiddenJson.error?.message?.includes('STUDENT'),
    'Books Customer Ledger correctly rejected with 403 Role STUDENT not permitted'
  );

  // 5. Student uses 1-Click Business Org Provisioning (POST /api/v1/auth/ensure-business-org)
  console.log('\n--- 3. Testing 1-Click Business Org Provisioning ---');
  const ensureBizRes = await app.request('/api/v1/auth/ensure-business-org', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({ orgName: 'Rahul Stationery & Traders' }),
  });
  const ensureBizJson = await ensureBizRes.json();
  assert(ensureBizRes.status === 201 && ensureBizJson.success, 'Business Org auto-provisioned (201 Created)');
  assert(ensureBizJson.data?.role === 'OWNER', 'User is OWNER in newly created Business Org');
  const bizToken = ensureBizJson.data?.accessToken;
  const bizOrgId = ensureBizJson.data?.orgId;

  // 6. With Business Org Token, Books Customer Ledger and Invoicing MUST SUCCEED (200/201)
  console.log('\n--- 4. Testing Business Operations with OWNER Role ---');
  const bizLedgerRes = await app.request('/api/v1/books/customers', {
    method: 'GET',
    headers: { Authorization: `Bearer ${bizToken}` },
  });
  const bizLedgerJson = await bizLedgerRes.json();
  assert(bizLedgerRes.status === 200 && bizLedgerJson.success, 'Books Customer Ledger loaded successfully with OWNER token (200)');

  const createInvoiceRes = await app.request('/api/v1/books/invoices', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${bizToken}`,
    },
    body: JSON.stringify({
      customerName: 'Shri Ram Traders',
      status: 'ISSUED',
      items: [{ description: 'Accounts Register & Pens', qty: 10, unitPrice: 200 }],
    }),
  });
  const createInvoiceJson = await createInvoiceRes.json();
  assert(createInvoiceRes.status === 201 && createInvoiceJson.success, 'Invoice created in private business org (201)');
  assert((createInvoiceJson.data?.org_id || createInvoiceJson.data?.invoice?.org_id) === bizOrgId, 'Invoice correctly isolated to business org');

  // 7. Test Statutory Institutional Single-School Enrollment Limit (Default ON)
  console.log('\n--- 5. Testing Institutional Single-School Enrollment Limit ---');
  // Create School Org B
  const schoolBRes = await app.request('/api/v1/auth/register-org', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `Vedic Vidyapeeth ${stamp}`,
      orgType: 'SCHOOL',
      ownerEmail: `school.b.${stamp}@nasven.com`,
      ownerName: 'Pradhanacharya Ji',
      ownerPassword: password,
    }),
  });
  const schoolBJson = await schoolBRes.json();
  const schoolBOrgId = schoolBJson.data?.organization?.orgId;
  const schoolBAdminToken = schoolBJson.data?.tokens?.accessToken;

  // School B checks eligibility of this student who is already studying in School Org A
  const eligCheckRes = await app.request(
    `/api/v1/auth/institutional-rules/eligibility?orgId=${schoolBOrgId}&userId=${studentUserId}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${schoolBAdminToken}` },
    }
  );
  const eligCheckJson = await eligCheckRes.json();
  assert(eligCheckRes.status === 200 && !eligCheckJson.data?.allowed, 'Eligibility check correctly disallows concurrent regular school enrollment');
  assert(Boolean(eligCheckJson.data?.reason), `Statutory TC rule reason provided: ${eligCheckJson.data?.reason}`);

  // School B attempting to add student as STUDENT directly should fail
  const addStudentBRes = await app.request('/api/v1/auth/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${schoolBAdminToken}`,
    },
    body: JSON.stringify({
      email: studentEmail,
      fullName: 'Vidhyarthi Rahul',
      role: 'STUDENT',
    }),
  });
  const addStudentBJson = await addStudentBRes.json();
  assert(
    addStudentBRes.status === 400 && addStudentBJson.error?.message?.includes('नियमित रूप से अध्ययनरत'),
    'School Org B enrollment blocked with statutory TC requirement message'
  );

  // 8. Test Institutional Policy Customization (Coaching / Open Academy)
  console.log('\n--- 6. Testing Institutional Policy Flexibility for Open Coaching ---');
  const updatePolicyRes = await app.request('/api/v1/auth/institutional-rules', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${schoolBAdminToken}`,
    },
    body: JSON.stringify({
      enforce_single_school_enrollment: false,
      allow_concurrent_coaching: true,
    }),
  });
  const updatePolicyJson = await updatePolicyRes.json();
  assert(updatePolicyRes.status === 200 && updatePolicyJson.success, 'School Org B relaxed enrollment policy for open courses');

  // Now eligibility check should allow enrollment
  const eligCheck2Res = await app.request(
    `/api/v1/auth/institutional-rules/eligibility?orgId=${schoolBOrgId}&userId=${studentUserId}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${schoolBAdminToken}` },
    }
  );
  const eligCheck2Json = await eligCheck2Res.json();
  assert(eligCheck2Json.data?.allowed === true, 'Student now allowed to enroll in open coaching academy');

  console.log('\n=============================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('=============================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
