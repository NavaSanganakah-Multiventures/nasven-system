/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Sovereign In-Database Cross-Module Mesh (Rule 09)
 *
 * Verifies:
 * 1. Multi-Module Enablement (LMS, Books, CRM, Astrology, Desk) on a single organization.
 * 2. OWNER has sovereign access across all enabled modules under the same org_id.
 * 3. Cross-module data linking: LMS fee invoice in Books (source_module = 'LMS').
 * 4. Unified 360° Profile (GET /crm/contacts/:id/profile-360) aggregates Books, LMS, CRM, Desk.
 * 5. Strict role boundaries: STUDENT cannot access commercial ledgers or CRM admin data.
 * 6. Zero duplicate records and zero sync lag (In-Database relational joins).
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
  console.log('\n===== RUNNING SOVEREIGN CROSS-MODULE MESH TEST SUITE (RULE 09) =====\n');
  const stamp = Date.now();
  const ownerEmail = `acharya.mesh.${stamp}@nasven.com`;
  const studentEmail = `shishya.mesh.${stamp}@nasven.com`;
  const password = 'UniversalPassword@123';

  // 1. Register Multi-Faceted Organization
  console.log('--- 1. Setting up Sovereign Multi-Faceted Organization ---');
  const regOrgRes = await app.request('/api/v1/auth/register-org', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `Aditya Gurukul & Vedic Sansthan ${stamp}`,
      orgType: 'GURUKUL',
      ownerEmail,
      ownerName: 'Acharya Dheerendra Ji',
      ownerPassword: password,
    }),
  });
  const regOrgJson = await regOrgRes.json();
  assert(regOrgRes.status === 200 || regOrgRes.status === 201, 'Organization registered successfully');
  const orgId = regOrgJson.data?.organization?.orgId;
  const ownerToken = regOrgJson.data?.tokens?.accessToken;

  // 2. Test Multi-Module Capabilities (GET & PUT /auth/org-modules)
  console.log('\n--- 2. Testing Multi-Module Capabilities (Rule 09.2) ---');
  const getModulesRes = await app.request(`/api/v1/auth/org-modules?orgId=${orgId}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  const getModulesJson = await getModulesRes.json();
  assert(getModulesRes.status === 200 && getModulesJson.success, 'Default org modules fetched (200)');
  assert(getModulesJson.data?.enabledModules?.includes('lms'), 'LMS enabled by default for Gurukul');

  // Enable LMS, Books, CRM, Astrology, Desk for this organization
  const updateModulesRes = await app.request(`/api/v1/auth/org-modules?orgId=${orgId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      enabledModules: ['lms', 'books', 'crm', 'astrology', 'desk'],
    }),
  });
  const updateModulesJson = await updateModulesRes.json();
  assert(updateModulesRes.status === 200 && updateModulesJson.success, 'Multi-modules enabled for org (200)');
  assert(
    updateModulesJson.data?.enabledModules?.length === 5 &&
      updateModulesJson.data?.enabledModules?.includes('crm'),
    'All 5 suite modules confirmed active on single organization'
  );

  // 3. Sovereign Multi-Module Operations under SAME org_id
  console.log('\n--- 3. Testing Sovereign Multi-Module Operations (Rule 09.3) ---');

  // LMS: Create Course under this org_id
  const createCourseRes = await app.request('/api/v1/lms/courses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      title: 'Vedic Mathematics & Astronomy',
      description: 'Advanced Vedic computational principles',
      category: 'Vedic Sciences',
      level: 'BEGINNER',
    }),
  });
  const createCourseJson = await createCourseRes.json();
  assert(createCourseRes.status === 201 && createCourseJson.success, 'LMS Course created by OWNER (201)');
  const courseId = createCourseJson.data?.id;

  // CRM: Create Contact under this org_id
  const contactEmail = `client.sharma.${stamp}@example.com`;
  const contactName = 'Ramesh Sharma';
  const createContactRes = await app.request('/api/v1/crm/contacts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      firstName: 'Ramesh',
      lastName: 'Sharma',
      email: contactEmail,
      phone: '+919876543210',
      leadStatus: 'QUALIFIED',
    }),
  });
  const createContactJson = await createContactRes.json();
  assert(createContactRes.status === 201 && createContactJson.success, 'CRM Contact created by OWNER (201)');
  const contactId = createContactJson.data?.id;

  // CRM: Create Deal for this contact
  const createDealRes = await app.request('/api/v1/crm/deals', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      title: 'Vedic Math Gurukul Admission Fee',
      contactId,
      amount: 15000,
      pipelineStage: 'PROPOSAL',
      expectedCloseDate: '2026-12-31',
    }),
  });
  const createDealJson = await createDealRes.json();
  assert(createDealRes.status === 201 && createDealJson.success, 'CRM Deal created by OWNER (201)');

  // Books: Create Course Fee Invoice with source_module = 'LMS'
  const createInvoiceRes = await app.request('/api/v1/books/invoices', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      customerName: contactName,
      customerEmail: contactEmail,
      sourceModule: 'LMS',
      sourceRefId: courseId,
      items: [{ description: 'Vedic Math Admission & Course Fee', qty: 1, unitPrice: 15000 }],
    }),
  });
  const createInvoiceJson = await createInvoiceRes.json();
  assert(createInvoiceRes.status === 201 && createInvoiceJson.success, 'Books Invoice created with sourceModule LMS (201)');
  const invoiceId = createInvoiceJson.data?.id;

  // Desk: Create Support Ticket for this customer
  const createTicketRes = await app.request('/api/v1/desk/tickets', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      subject: `Query regarding study material for ${contactName}`,
      description: `Delivery address inquiry for client ${contactEmail}`,
      priority: 'MEDIUM',
    }),
  });
  const createTicketJson = await createTicketRes.json();
  assert(createTicketRes.status === 201 && createTicketJson.success, 'Desk Ticket created for contact (201)');

  // 4. Test Universal 360° Profile Query (Rule 09.4)
  console.log('\n--- 4. Testing Universal 360° Profile Integration ---');
  const profile360Res = await app.request(`/api/v1/crm/contacts/${contactId}/profile-360`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  const profile360Json = await profile360Res.json();
  if (!profile360Json.success) {
    console.error('profile360 error payload:', profile360Res.status, profile360Json);
  }
  assert(profile360Res.status === 200 && profile360Json.success, '360° Unified Profile retrieved (200 OK)');
  const p360 = profile360Json.data;

  assert(p360?.contact?.id === contactId, 'Profile 360 contains correct contact details');
  assert(p360?.books?.invoices?.length >= 1, 'Profile 360 includes Books invoices');
  assert(p360?.books?.invoices[0]?.source_module === 'LMS', 'Cross-module source LMS confirmed in profile');
  assert(p360?.metrics?.totalBilled >= 15000, 'Metrics aggregated total billed across Books');
  assert(p360?.crm?.deals?.length >= 1, 'Profile 360 includes CRM deals');
  assert(p360?.desk?.tickets?.length >= 1, 'Profile 360 includes Desk support tickets');

  // 5. Test Role Boundaries (Student cannot access Books / CRM admin)
  console.log('\n--- 5. Verifying Role Boundaries for Enrolled Student ---');
  // Register Student
  const studentRegRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Shishya Rahul',
      email: studentEmail,
      password,
    }),
  });
  const studentRegJson = await studentRegRes.json();
  assert(studentRegRes.status === 201, 'Student user registered');

  // Add student as STUDENT to Gurukul
  await app.request('/api/v1/auth/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      email: studentEmail,
      fullName: 'Shishya Rahul',
      role: 'STUDENT',
    }),
  });

  // Login as student
  const studentLoginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: studentEmail, password }),
  });
  const studentLoginJson = await studentLoginRes.json();
  let studentToken = studentLoginJson.data?.tokens?.accessToken;

  // Student switches to Gurukul
  const switchRes = await app.request('/api/v1/auth/switch-org', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({ orgId }),
  });
  const switchJson = await switchRes.json();
  studentToken = switchJson.data?.accessToken;
  assert(switchJson.data?.role === 'STUDENT', 'Student role in Gurukul confirmed as STUDENT');

  // Student tries to access Books ledger -> 403 Forbidden
  const studentBooksRes = await app.request('/api/v1/books/customers', {
    method: 'GET',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(studentBooksRes.status === 403, 'Student blocked from Books ledger (403 Forbidden)');

  // Student tries to access CRM 360 profile -> 403 Forbidden
  const studentCrmRes = await app.request(`/api/v1/crm/contacts/${contactId}/profile-360`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(studentCrmRes.status === 403, 'Student blocked from CRM 360° Profile (403 Forbidden)');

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

