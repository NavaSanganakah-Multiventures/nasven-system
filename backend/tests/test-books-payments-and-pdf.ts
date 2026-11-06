/**
 * Integration Test: Books Module — GST Invoicing, Payments, Customer Ledger & PDF Generation
 * Verifies that:
 * 1. GST Invoice is created with automated 18% GST and line items.
 * 2. Official Tax Invoice HTML/PDF endpoint renders valid branded document.
 * 3. Partial payment records receipt and transitions status to PARTIALLY_PAID.
 * 4. Full settlement records receipt and transitions status to PAID.
 * 5. GET /api/v1/books/payments returns all receipts for the organization.
 * 6. GET /api/v1/books/customers calculates outstanding ledger balance.
 * 7. GET /api/v1/books/reports/gst aggregates monthly turnover and tax.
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
  console.log('\n===== RUNNING BOOKS GST INVOICING, PAYMENTS & PDF TEST SUITE =====\n');
  const stamp = Date.now();
  const email = `books.test.${stamp}@nasven.com`;
  const password = 'BooksPassword@123';

  // 1. Register test business owner
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Finance Master',
      email,
      password,
      orgName: 'Finance Solutions Pvt Ltd',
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

  // 2. Create GST Invoice
  const invRes = await app.request('/api/v1/books/invoices', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      customerName: 'Shri Ram Infotech Solutions',
      customerGstin: '23AAMCN2157L1Z5',
      customerEmail: 'finance@shriraminfo.in',
      customerPhone: '+919876543210',
      billingAddress: 'Bhopal, Madhya Pradesh',
      dueDate: '2026-12-15',
      items: [
        { description: 'ERP Cloud License', qty: 1, unitPrice: 50000.0 },
        { description: 'Vedic Analytics Gateway', qty: 1, unitPrice: 10000.0 },
      ],
      notes: 'Payment due within 30 days',
    }),
  });
  const invJson = await invRes.json();
  assert(invRes.status === 201 && invJson.success, 'GST Invoice created (201)');

  const invoice = invJson.data;
  const invoiceId = invoice?.id;
  assert(Number(invoice?.subtotal_amount) === 60000, 'Subtotal correctly computed as 60000');
  assert(Number(invoice?.tax_amount) === 10800, '18% GST correctly computed as 10800');
  assert(invoice?.status === 'ISSUED', 'Initial invoice status is ISSUED');

  // 3. Render / Download GST Tax Invoice HTML/PDF
  const pdfRes = await app.request(`/api/v1/books/invoices/${invoiceId}/pdf`, {
    method: 'GET',
    headers: authHeader,
  });
  const pdfHtml = await pdfRes.text();
  assert(pdfRes.status === 200, 'GET /invoices/:id/pdf returned 200 OK');
  assert(pdfHtml.includes('TAX INVOICE'), 'HTML contains TAX INVOICE header');
  assert(pdfHtml.includes('Shri Ram Infotech Solutions'), 'HTML contains customer name');
  assert(pdfHtml.includes('ERP Cloud License'), 'HTML contains line items');
  assert(pdfHtml.includes('NAVASANGANAKAH MULTIVENTURES'), 'HTML contains parent company branding');

  // 4. Record Partial Payment (₹20,000 out of ₹70,800)
  const partPayRes = await app.request(`/api/v1/books/invoices/${invoiceId}/payments`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      amount: 20000.0,
      paymentMethod: 'UPI',
      transactionReference: 'UPI-IND-77192801',
      receiptNumber: `RCP-${stamp}-1`,
      notes: 'Part advance payment',
    }),
  });
  const partPayJson = await partPayRes.json();
  assert(partPayRes.status === 201 && partPayJson.success, 'Partial payment recorded (201)');
  assert(partPayJson.data?.invoice?.status === 'PARTIALLY_PAID', 'Invoice transitioned to PARTIALLY_PAID');
  assert(Number(partPayJson.data?.invoice?.paid_amount) === 20000, 'Paid amount is 20000');

  // 5. Record Remaining Balance Settlement (₹50,800)
  const fullPayRes = await app.request(`/api/v1/books/invoices/${invoiceId}/payments`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      amount: 50800.0,
      paymentMethod: 'BANK_TRANSFER',
      transactionReference: 'NEFT-AXIS-991823',
      receiptNumber: `RCP-${stamp}-2`,
      notes: 'Final balance settlement',
    }),
  });
  const fullPayJson = await fullPayRes.json();
  assert(fullPayRes.status === 201 && fullPayJson.success, 'Remaining balance payment recorded (201)');
  assert(fullPayJson.data?.invoice?.status === 'PAID', 'Invoice transitioned to PAID');
  assert(Number(fullPayJson.data?.invoice?.paid_amount) === 70800, 'Total paid amount is 70800');

  // 6. List Payments for Invoice
  const listPayRes = await app.request(`/api/v1/books/payments?invoiceId=${invoiceId}`, {
    method: 'GET',
    headers: authHeader,
  });
  const listPayJson = await listPayRes.json();
  assert(listPayRes.status === 200 && listPayJson.success, 'GET /payments succeeded (200)');
  assert(listPayJson.data?.total === 2, 'Total 2 payment receipts found for invoice');

  // 7. Customer Ledger Directory
  const ledgerRes = await app.request('/api/v1/books/customers', {
    method: 'GET',
    headers: authHeader,
  });
  const ledgerJson = await ledgerRes.json();
  assert(ledgerRes.status === 200 && ledgerJson.success, 'GET /customers ledger succeeded (200)');
  const clientRow = ledgerJson.data?.customers?.find(
    (c: any) => c.customerName === 'Shri Ram Infotech Solutions'
  );
  assert(Boolean(clientRow), 'Customer found in ledger');
  assert(clientRow?.outstandingBalance === 0, 'Customer outstanding balance is 0 after full payment');

  // 8. GST Report Summary
  const gstRes = await app.request('/api/v1/books/reports/gst', {
    method: 'GET',
    headers: authHeader,
  });
  const gstJson = await gstRes.json();
  assert(gstRes.status === 200 && gstJson.success, 'GET /reports/gst succeeded (200)');
  assert(gstJson.data?.taxableTurnover >= 60000, 'GST taxable turnover aggregated correctly');
  assert(gstJson.data?.totalTax >= 10800, 'Total GST aggregated correctly');

  console.log(`\n==================================================`);
  console.log(`TOTAL PASSED: ${passed}`);
  console.log(`TOTAL FAILED: ${failed}`);
  console.log(`==================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
