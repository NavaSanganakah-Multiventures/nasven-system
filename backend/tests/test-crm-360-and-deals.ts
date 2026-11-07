/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: CRM 360° Data Mesh, Bulk Import & Deal-to-Invoice Conversion
 * Verifies:
 * 1. Bulk Contact Import (POST /api/v1/crm/contacts/bulk).
 * 2. Deal Creation & Lifecycle Updating (PUT /api/v1/crm/deals/:id).
 * 3. 1-Click Conversion of Deal to Books GST Invoice (POST /api/v1/crm/deals/:id/convert-to-invoice).
 * 4. Sovereign 360-Degree Cross-Module Profile Aggregation (GET /api/v1/crm/contacts/:id/profile-360).
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';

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
  console.log('\n===== RUNNING CRM 360° MESH, BULK IMPORT & DEAL INVOICE TEST SUITE =====\n');
  const stamp = Date.now();
  const email = `crm_director_${stamp}@nasven.com`;
  const password = 'CrmPassword@123';

  // 1. Register test business owner
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'CRM Director',
      email,
      password,
      orgName: `CRM 360 Org ${stamp}`,
    }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201 && regJson.success, 'Registration succeeded (201)');

  const token: string = regJson.data?.tokens?.accessToken;
  assert(Boolean(token), 'Access token received');

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // ---------------------------------------------------------------------------
  // Part 1: Bulk Contact Import
  // ---------------------------------------------------------------------------
  console.log('--- 1. Testing Bulk Contact Import ---');
  const bulkRes = await app.request('/api/v1/crm/contacts/bulk', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      contacts: [
        {
          firstName: `Vedic_${stamp}`,
          lastName: 'Scholar',
          email: `vedic_${stamp}@example.com`,
          phone: '+919876543210',
          leadStatus: 'QUALIFIED',
          customFields: { institution: 'Gurukul University', city: 'Biaora' },
        },
        {
          firstName: `Jyotish_${stamp}`,
          lastName: 'Acharya',
          email: `jyotish_${stamp}@example.com`,
          phone: '+919826012345',
          leadStatus: 'NEW',
          customFields: { institution: 'Ephemeris Institute', city: 'Ujjain' },
        },
      ],
    }),
  });
  const bulkJson = await bulkRes.json();
  assert(bulkRes.status === 201, 'POST /api/v1/crm/contacts/bulk returned HTTP 201 Created');
  assert(bulkJson.data?.importedCount === 2, 'Successfully imported 2 contacts in single atomic call');

  const contactA = bulkJson.data?.contacts?.[0];
  const contactB = bulkJson.data?.contacts?.[1];
  assert(Boolean(contactA?.id), `Contact A created with UUID: ${contactA?.id}`);

  // ---------------------------------------------------------------------------
  // Part 2: Deal Creation & Lifecycle Updating
  // ---------------------------------------------------------------------------
  console.log('\n--- 2. Testing Deal Lifecycle & Updating ---');
  const createDealRes = await app.request('/api/v1/crm/deals', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      title: `Gurukul Multi-Campus ERP Implementation - ${stamp}`,
      contactId: contactA.id,
      pipelineStage: 'QUALIFICATION',
      amount: 150000,
      currency: 'INR',
      probability: 40,
      notes: 'Initial scope discussions on Vedic timetable sync',
    }),
  });
  const createDealJson = await createDealRes.json();
  assert(createDealRes.status === 201, 'POST /api/v1/crm/deals returned HTTP 201');
  const dealId = createDealJson.data?.id;
  assert(Boolean(dealId), `Deal created with ID: ${dealId}`);

  // Update deal to NEGOTIATION with new amount
  const updateDealRes = await app.request(`/api/v1/crm/deals/${dealId}`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      pipelineStage: 'NEGOTIATION',
      amount: 175000,
      probability: 85,
      notes: 'Final contract drafted with commercial approval',
    }),
  });
  const updateDealJson = await updateDealRes.json();
  assert(updateDealRes.status === 200, 'PUT /api/v1/crm/deals/:id returned HTTP 200');
  assert(updateDealJson.data?.pipeline_stage === 'NEGOTIATION', 'Deal stage updated to NEGOTIATION');
  assert(Number(updateDealJson.data?.amount) === 175000, 'Deal valuation updated to ₹1,75,000');

  // ---------------------------------------------------------------------------
  // Part 3: Sovereign 1-Click Conversion to Books GST Invoice (Rule 09)
  // ---------------------------------------------------------------------------
  console.log('\n--- 3. Testing 1-Click Deal Conversion to Books Invoice ---');
  const convertRes = await app.request(`/api/v1/crm/deals/${dealId}/convert-to-invoice`, {
    method: 'POST',
    headers: authHeaders,
  });
  const convertJson = await convertRes.json();
  assert(convertRes.status === 201, 'POST /api/v1/crm/deals/:id/convert-to-invoice returned HTTP 201');
  assert(convertJson.data?.deal?.pipeline_stage === 'CLOSED_WON', 'Deal automatically set to CLOSED_WON upon invoice conversion');
  
  const createdInvoice = convertJson.data?.invoice;
  assert(Boolean(createdInvoice?.invoice_number), `Books GST Invoice generated: ${createdInvoice?.invoice_number}`);
  assert(createdInvoice?.source_module === 'crm', 'Invoice source_module tagged strictly as crm');
  assert(createdInvoice?.source_ref_id === dealId, 'Invoice source_ref_id linked to deal UUID');
  assert(Number(createdInvoice?.total_amount) === 175000, 'Invoice total matches deal valuation');

  // ---------------------------------------------------------------------------
  // Part 4: 360-Degree Unified Profile Aggregation (Rule 09)
  // ---------------------------------------------------------------------------
  console.log('\n--- 4. Testing Sovereign 360-Degree Profile ---');
  const profileRes = await app.request(`/api/v1/crm/contacts/${contactA.id}/profile-360`, {
    method: 'GET',
    headers: authHeaders,
  });
  const profileJson = await profileRes.json();
  assert(profileRes.status === 200, 'GET /api/v1/crm/contacts/:id/profile-360 returned HTTP 200');
  assert(profileJson.data?.contact?.id === contactA.id, '360 Profile returned for target contact');
  assert(profileJson.data?.metrics?.dealsCount >= 1, 'Metrics reflected active CRM deal count');
  assert(profileJson.data?.crm?.deals?.some((d: any) => d.id === dealId), 'Linked deal visible in 360 CRM deals list');
  assert(
    profileJson.data?.books?.invoices?.some((inv: any) => inv.id === createdInvoice.id),
    'Newly converted Books invoice seamlessly integrated in 360 Books view'
  );

  // ---------------------------------------------------------------------------
  // Cleanup Test Records
  // ---------------------------------------------------------------------------
  try {
    await db.query('DELETE FROM books_invoices WHERE id = $1', [createdInvoice.id]);
    await db.query('DELETE FROM crm_deals WHERE id = $1', [dealId]);
    await db.query('DELETE FROM crm_contacts WHERE id IN ($1, $2)', [contactA.id, contactB.id]);
  } catch {
    // Ignore cleanup
  }

  console.log(`\n================================================================`);
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) process.exit(1);
  else process.exit(0);
}

run().catch((err) => {
  console.error('[FATAL ERROR IN TEST SUITE]:', err);
  process.exit(1);
});
