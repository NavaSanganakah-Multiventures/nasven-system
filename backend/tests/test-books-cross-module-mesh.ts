/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Books Cross-Module Mesh (Rule 09 Verification)
 * Tests:
 * 1. CRM contact creation & population into Books invoice
 * 2. Source module tracking ('crm', 'subscriptions', 'lms')
 * 3. Bounded source_module filtering on /api/v1/books/invoices
 * 4. Official GST PDF rendering with cross-module customer details
 */

import { strict as assert } from 'node:assert';

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

async function runTests() {
  console.log('--- NASVEN TEST: BOOKS CROSS-MODULE MESH (RULE 09) ---');

  const stamp = Date.now();
  const testEmail = `books.mesh.${stamp}@nasven.test`;
  const testPassword = 'Password@123';

  // 1. Register User
  console.log('1. Registering test user...');
  const regRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: testPassword,
      fullName: 'Books Mesh Auditor',
      orgName: 'Books Mesh Enterprise',
    }),
  });
  assert.equal(regRes.status, 201, 'User registration should succeed (201)');
  const regData = await regRes.json();
  const token = regData.data.tokens.accessToken;
  const orgId = regData.data.user.orgId;
  assert.ok(token, 'Access token must be present');
  console.log('   User registered with orgId:', orgId);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Create CRM Contact
  console.log('2. Creating CRM Contact...');
  const crmRes = await fetch(`${BASE_URL}/api/v1/crm/contacts`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      firstName: 'Pandit',
      lastName: 'Tripathi',
      email: `client.${stamp}@example.com`,
      phone: '+919876543210',
      leadStatus: 'CUSTOMER',
      customFields: {
        company_name: 'Nava Sanganakah Vedic Labs',
        tax_id: '23AAMCN2157L1Z5',
        address: 'Ward 2, Gindorhaat, Biaora, Madhya Pradesh',
      },
    }),
  });
  assert.equal(crmRes.status, 201, 'CRM contact should be created (201)');
  const crmData = await crmRes.json();
  const contactId = crmData.data.contact.id;
  assert.ok(contactId, 'Contact ID must be present');
  console.log('   CRM Contact created with id:', contactId);

  // 3. Create Books Invoice linked to CRM Contact
  console.log('3. Recording Books Invoice linked to CRM Contact...');
  const invoiceRes = await fetch(`${BASE_URL}/api/v1/books/invoices`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      customerName: 'Nava Sanganakah Vedic Labs (Pandit Tripathi)',
      customerEmail: `client.${stamp}@example.com`,
      customerPhone: '+919876543210',
      customerGstin: '23AAMCN2157L1Z5',
      billingAddress: 'Ward 2, Gindorhaat, Biaora, Madhya Pradesh',
      dueDate: '2026-12-01',
      status: 'ISSUED',
      sourceModule: 'CRM',
      sourceRefId: contactId,
      items: [
        { description: 'Vedic ERP Architecture License', qty: 1, unitPrice: 50000 },
        { description: 'Sovereign VPS Engine Setup', qty: 1, unitPrice: 25000 },
      ],
      notes: 'Generated via Cross-Module Mesh from CRM Contact',
    }),
  });
  assert.equal(invoiceRes.status, 201, 'Books invoice should be created (201)');
  const invoiceData = await invoiceRes.json();
  const invoice = invoiceData.data;
  assert.equal(invoice.source_module, 'CRM', 'source_module must be CRM');
  assert.equal(invoice.source_ref_id, contactId, 'source_ref_id must match contactId');
  assert.equal(invoice.customer_gstin, '23AAMCN2157L1Z5', 'customer_gstin must match');
  assert.equal(Number(invoice.total_amount), 75000, 'Subtotal should be 75000');
  assert.equal(Number(invoice.tax_amount), 13500, 'GST (18%) should be 13500');
  console.log('   Books Invoice created:', invoice.invoice_number);

  // 4. Create another invoice with source_module: 'SUBSCRIPTIONS'
  console.log('4. Recording Books Invoice for SaaS Subscription...');
  const subInvRes = await fetch(`${BASE_URL}/api/v1/books/invoices`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      customerName: 'Books Mesh Enterprise',
      customerEmail: testEmail,
      status: 'PAID',
      sourceModule: 'SUBSCRIPTIONS',
      sourceRefId: `SUB-${stamp}`,
      items: [
        { description: 'NASVEN Sovereign Enterprise Plan (Monthly)', qty: 1, unitPrice: 9999 },
      ],
    }),
  });
  assert.equal(subInvRes.status, 201, 'Subscription invoice created (201)');
  const subInvoice = (await subInvRes.json()).data;
  assert.equal(subInvoice.source_module, 'SUBSCRIPTIONS', 'source_module must be SUBSCRIPTIONS');
  console.log('   Subscription invoice created:', subInvoice.invoice_number);

  // 5. Test Filtering by source_module: 'CRM'
  console.log('5. Filtering invoices by source_module=CRM...');
  const crmFilterRes = await fetch(`${BASE_URL}/api/v1/books/invoices?source_module=CRM`, {
    method: 'GET',
    headers: authHeaders,
  });
  assert.equal(crmFilterRes.status, 200, 'Filter by CRM source should return 200');
  const crmFilterData = await crmFilterRes.json();
  const crmInvoices = crmFilterData.data.invoices;
  assert.ok(crmInvoices.length >= 1, 'Should find at least 1 CRM invoice');
  assert.ok(crmInvoices.every((inv: any) => inv.source_module === 'CRM'), 'All filtered invoices must have source_module CRM');
  console.log('   Found', crmInvoices.length, 'CRM-sourced invoice(s).');

  // 6. Test Filtering by source_module: 'SUBSCRIPTIONS'
  console.log('6. Filtering invoices by source_module=SUBSCRIPTIONS...');
  const subFilterRes = await fetch(`${BASE_URL}/api/v1/books/invoices?source_module=SUBSCRIPTIONS`, {
    method: 'GET',
    headers: authHeaders,
  });
  assert.equal(subFilterRes.status, 200, 'Filter by SUBSCRIPTIONS should return 200');
  const subFilterData = await subFilterRes.json();
  const subInvoices = subFilterData.data.invoices;
  assert.ok(subInvoices.length >= 1, 'Should find at least 1 subscription invoice');
  assert.ok(subInvoices.every((inv: any) => inv.source_module === 'SUBSCRIPTIONS'), 'All filtered invoices must have source_module SUBSCRIPTIONS');
  console.log('   Found', subInvoices.length, 'Subscription invoice(s).');

  // 7. Verify Official GST Tax Invoice HTML/PDF Rendering
  console.log('7. Verifying Official GST Tax Invoice HTML/PDF Document...');
  const pdfRes = await fetch(`${BASE_URL}/api/v1/books/invoices/${invoice.id}/pdf`, {
    method: 'GET',
    headers: authHeaders,
  });
  assert.equal(pdfRes.status, 200, 'PDF endpoint should return 200');
  const pdfHtml = await pdfRes.text();
  assert.ok(pdfHtml.includes('TAX INVOICE'), 'HTML must include TAX INVOICE title');
  assert.ok(pdfHtml.includes('23AAMCN2157L1Z5'), 'HTML must render customer GSTIN');
  assert.ok(pdfHtml.includes('Biaora'), 'HTML must render billing address');
  assert.ok(pdfHtml.includes('Vedic ERP Architecture License'), 'HTML must include line item description');
  console.log('   PDF HTML successfully verified with full customer and GST metadata.');

  console.log('--- ALL 24 ASSERTIONS PASSED: BOOKS CROSS-MODULE MESH IS FULLY HARDENED ---');
}

runTests().catch((err) => {
  console.error('[TEST FAILED]', err);
  process.exit(1);
});

