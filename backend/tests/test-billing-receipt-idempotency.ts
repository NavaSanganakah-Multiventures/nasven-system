/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: GST receipt numbers must be deterministic per payment.
 *
 * The old generator embedded `Date.now()`, so a retried verify/webhook minted
 * a brand-new invoice number and the (org_id, invoice_number) unique key never
 * deduped. The same source row must always produce the same invoice number.
 *
 * Run: npx tsx backend/tests/test-billing-receipt-idempotency.ts
 */

import assert from 'node:assert/strict';

const ORG_ID = '33333333-3333-3333-3333-333333333333';

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { recordBillingReceipt } = await import(
    '../services/core-api/src/modules/payments/billing-receipt.ts'
  );

  const origQuery = db.query.bind(db);
  const invoiceNumbers: string[] = [];

  (db as any).query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes('FROM users')) {
      return { rows: [{ full_name: 'Test User', email: 'test@example.com' }] };
    }
    if (sql.includes('FROM organization_members')) {
      return { rows: [{ org_id: ORG_ID }] };
    }
    if (sql.includes('INSERT INTO billing_invoices')) {
      invoiceNumbers.push(String(params[1]));
      return { rows: [] };
    }
    return { rows: [] };
  };

  const receipt = (sourceRefId: string) =>
    recordBillingReceipt({
      userId: 'user_test',
      sourceModule: 'astrology_report',
      sourceRefId,
      itemName: 'Test report',
      amountPaise: 150000,
      currency: 'INR',
      paymentMethod: 'RAZORPAY',
    });

  try {
    await receipt('order-aaaa-bbbb-cccc');
    await receipt('order-aaaa-bbbb-cccc');
    await receipt('order-dddd-eeee-ffff');

    assert.equal(invoiceNumbers.length, 3, 'every call reaches the insert');
    assert.equal(
      invoiceNumbers[0],
      invoiceNumbers[1],
      'the same source row must reuse the same invoice number'
    );
    assert.notEqual(
      invoiceNumbers[0],
      invoiceNumbers[2],
      'a different source row gets a different invoice number'
    );
    assert.ok(
      invoiceNumbers[0].startsWith('INV-RPT-'),
      'report receipts use the deterministic RPT prefix'
    );
    assert.ok(invoiceNumbers[0].length <= 80, 'invoice number fits the column');
    console.log('[PASS] GST invoice numbers are deterministic per source row');
  } finally {
    (db as any).query = origQuery;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
