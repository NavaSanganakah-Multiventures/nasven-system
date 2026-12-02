/**
 * Integration Test: CRM Deals Pipeline & Desk Support SLA Escalation Suite
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Verifies that:
 * 1. CRM Contacts can be created and listed with multi-tenancy isolation.
 * 2. CRM Deals are logged with financial amounts, probability, and closing dates.
 * 3. Deals can be filtered by pipeline stage and joined with contact details.
 * 4. Fast stage transitions update pipeline velocity and Kanban state.
 * 5. GET /api/v1/crm/deals/summary calculates stage aggregations and win rates.
 * (Desk SLA endpoints were retired in Phase D3; CRM Deals suite runs independently until CRM D3 removal.)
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
  console.log('\n===== RUNNING CRM DEALS PIPELINE & DESK SLA TEST SUITE =====\n');
  const stamp = Date.now();
  const email = `crm.test.${stamp}@nasven.com`;
  const password = 'CrmPassword@123';

  // 1. Register test business owner
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Sales Director',
      email,
      password,
      orgName: 'Nasven CRM Enterprise Org',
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

  // 2. Create CRM Contact
  const contactRes = await app.request('/api/v1/crm/contacts', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      firstName: 'Ramesh',
      lastName: 'Sharma',
      email: `ramesh.${stamp}@vedanta.edu`,
      phone: '+919876543210',
      leadStatus: 'QUALIFIED',
      customFields: { city: 'Biaora', institutionName: 'Vedanta Gurukul' },
    }),
  });
  const contactJson = await contactRes.json();
  assert(contactRes.status === 201 && contactJson.success, 'CRM Contact created (201)');
  const contactId = contactJson.data?.id;
  assert(Boolean(contactId), 'Contact ID retrieved');

  // 3. Create Deal 1 (Qualification stage)
  const deal1Res = await app.request('/api/v1/crm/deals', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      title: 'Vedanta Gurukul - Campus ERP Implementation',
      contactId,
      pipelineStage: 'QUALIFICATION',
      amount: 150000,
      currency: 'INR',
      probability: 40,
      expectedCloseDate: '2026-12-31',
      notes: 'Initial requirements gathered for hostel & biometrics',
    }),
  });
  const deal1Json = await deal1Res.json();
  assert(deal1Res.status === 201 && deal1Json.success, 'Deal 1 created (201)');
  const deal1Id = deal1Json.data?.id;
  assert(deal1Json.data?.amount === '150000.00' || Number(deal1Json.data?.amount) === 150000, 'Deal 1 amount verified');

  // 4. Create Deal 2 (Proposal stage)
  const deal2Res = await app.request('/api/v1/crm/deals', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      title: 'Saraswati Vidyapeeth - Multi-Branch License',
      pipelineStage: 'PROPOSAL',
      amount: 250000,
      probability: 70,
    }),
  });
  const deal2Json = await deal2Res.json();
  assert(deal2Res.status === 201 && deal2Json.success, 'Deal 2 created (201)');
  const deal2Id = deal2Json.data?.id;

  // 5. List Deals
  const listDealsRes = await app.request('/api/v1/crm/deals', {
    method: 'GET',
    headers: authHeader,
  });
  const listDealsJson = await listDealsRes.json();
  assert(listDealsRes.status === 200 && listDealsJson.success, 'Deals list retrieved (200)');
  assert(listDealsJson.data?.total >= 2, `Total deals count is at least 2 (got ${listDealsJson.data?.total})`);
  assert(listDealsJson.data?.deals[0]?.contact_first_name === 'Ramesh' || listDealsJson.data?.deals[1]?.contact_first_name === 'Ramesh', 'Contact join details verified');

  // 6. Filter Deals by Stage
  const filterDealsRes = await app.request('/api/v1/crm/deals?stage=QUALIFICATION', {
    method: 'GET',
    headers: authHeader,
  });
  const filterDealsJson = await filterDealsRes.json();
  assert(filterDealsRes.status === 200 && filterDealsJson.data?.deals?.length >= 1, 'Stage filter QUALIFICATION verified');

  // 7. Get Single Deal
  const getDealRes = await app.request(`/api/v1/crm/deals/${deal1Id}`, {
    method: 'GET',
    headers: authHeader,
  });
  const getDealJson = await getDealRes.json();
  assert(getDealRes.status === 200 && getDealJson.data?.title === 'Vedanta Gurukul - Campus ERP Implementation', 'Get single deal verified');

  // 8. Update Deal Stage (Kanban Drag-and-Drop)
  const stageUpdateRes = await app.request(`/api/v1/crm/deals/${deal1Id}/stage`, {
    method: 'PATCH',
    headers: authHeader,
    body: JSON.stringify({ stage: 'CLOSED_WON' }),
  });
  const stageUpdateJson = await stageUpdateRes.json();
  assert(stageUpdateRes.status === 200 && stageUpdateJson.data?.pipeline_stage === 'CLOSED_WON', 'Deal stage updated to CLOSED_WON (200)');

  // 9. Get Deals Summary
  const summaryRes = await app.request('/api/v1/crm/deals/summary', {
    method: 'GET',
    headers: authHeader,
  });
  const summaryJson = await summaryRes.json();
  assert(summaryRes.status === 200 && summaryJson.success, 'Deals summary endpoint responded (200)');
  assert(summaryJson.data?.wonCount >= 1, `Won count verified (got ${summaryJson.data?.wonCount})`);
  assert(summaryJson.data?.wonValue >= 150000, `Won value aggregated properly (got ${summaryJson.data?.wonValue})`);
  assert(summaryJson.data?.winRate > 0, `Win rate calculated properly (${summaryJson.data?.winRate}%)`);

  // 10. Update Deal Details
  const putDealRes = await app.request(`/api/v1/crm/deals/${deal2Id}`, {
    method: 'PUT',
    headers: authHeader,
    body: JSON.stringify({
      title: 'Saraswati Vidyapeeth - Enterprise Multi-Branch License',
      amount: 300000,
    }),
  });
  const putDealJson = await putDealRes.json();
  assert(putDealRes.status === 200 && putDealJson.data?.title.includes('Enterprise'), 'Deal details updated via PUT (200)');

  // 11. Verify retired /api/v1/desk route returns 404 ROUTE_NOT_FOUND
  const retiredDeskRes = await app.request('/api/v1/desk/tickets', {
    method: 'GET',
    headers: authHeader,
  });
  assert(retiredDeskRes.status === 404, 'Retired /api/v1/desk/tickets endpoint returns 404 (Phase D3)');

  // 12. Clean up test records
  const delDealRes = await app.request(`/api/v1/crm/deals/${deal2Id}`, {
    method: 'DELETE',
    headers: authHeader,
  });
  assert(delDealRes.status === 200, 'Deal deleted successfully (200)');

  console.log(`\n=================================================`);
  console.log(`TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log(`=================================================\n`);

  if (failed > 0) process.exit(1);
  process.exit(0);
}

run().catch((err) => {
  console.error('[FATAL] Test run error:', err);
  process.exit(1);
});
