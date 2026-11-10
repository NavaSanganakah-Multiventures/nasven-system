/**
 * Local end-to-end check for the Books payables loop (Phase 2).
 * Runs the real services against a real PostgreSQL database.
 */

import { db } from '../services/core-api/src/core/db/pool';
import { createVendor, listVendors, recordVendorPayment } from '../services/core-api/src/modules/books/books.vendors.service';
import { createPurchaseBill, getItcSummary, listPurchaseBills } from '../services/core-api/src/modules/books/books.purchases.service';
import { createExpense, getExpenseBreakdown } from '../services/core-api/src/modules/books/books.expenses.service';
import { buildIrpPayload, generateEInvoice } from '../services/core-api/src/modules/books/books.einvoice.service';
import { getTrialBalance, getProfitAndLoss } from '../services/core-api/src/modules/books/books.financial-reports.service';
import { BooksService } from '../services/core-api/src/modules/books/books.service';

let pass = 0;
let fail = 0;

function check(cond: boolean, name: string, detail = '') {
  if (cond) { console.log(`[PASS] ${name}`); pass++; }
  else { console.error(`[FAIL] ${name} ${detail}`); fail++; }
}

async function main() {
  const tag = Date.now().toString(36);
  const org = await db.query(
    `INSERT INTO organizations (name, slug, org_type) VALUES ('Payables Test', $1, 'BUSINESS') RETURNING id`,
    [`payables-${tag}`]
  );
  const orgId = org.rows[0].id;
  await db.query(
    `INSERT INTO books_org_gstins (org_id, gstin, legal_name, state_code, is_primary)
     VALUES ($1, '23AAMCN2157L1Z8', 'Payables Test', '23', TRUE)`,
    [orgId]
  );

  // 1. Vendor master
  const vendor = await createVendor(orgId, { name: 'Indore Supplies', gstin: '23AAACB1234C1ZX', stateCode: '23' });
  check(Boolean(vendor.id), 'Vendor created');
  const vendors = await listVendors(orgId);
  check(vendors.length === 1, 'Vendor appears in the master', `got ${vendors.length}`);

  // 2. Intra-state purchase: CGST + SGST input credit
  const localBill = await createPurchaseBill(orgId, {
    vendorId: vendor.id,
    vendorName: 'Indore Supplies',
    vendorGstin: '23AAACB1234C1ZX',
    billNumber: 'IND-101',
    billDate: '2026-11-05',
    items: [{ description: 'Raw material', qty: 10, unitPrice: 1000, gstRate: 18 }],
  });
  check(Number(localBill.cgst_amount) === 900, 'Intra-state purchase: CGST 900', String(localBill.cgst_amount));
  check(Number(localBill.sgst_amount) === 900, 'Intra-state purchase: SGST 900', String(localBill.sgst_amount));
  check(Number(localBill.igst_amount) === 0, 'Intra-state purchase: no IGST');
  check(Number(localBill.total_amount) === 11800, 'Purchase total is 11,800', String(localBill.total_amount));
  check(Boolean(localBill.journal_entry_id), 'Purchase bill posted a journal entry');
  check(String(localBill.bill_number).startsWith('PB-') === false, 'Vendor bill number preserved');

  // 3. Inter-state purchase: IGST only
  const remoteBill = await createPurchaseBill(orgId, {
    vendorName: 'Pune Traders',
    vendorGstin: '27AAACB1234C1Z9',
    billNumber: 'PUN-77',
    billDate: '2026-11-06',
    items: [{ description: 'Components', qty: 5, unitPrice: 2000, gstRate: 18 }],
  });
  check(Number(remoteBill.igst_amount) === 1800, 'Inter-state purchase: IGST 1,800', String(remoteBill.igst_amount));
  check(Number(remoteBill.cgst_amount) === 0, 'Inter-state purchase: no CGST');

  // 4. ITC summary
  const itc = await getItcSummary(orgId, '2026-11-01', '2026-11-30');
  check(itc.bills === 2, 'ITC summary counts both bills', String(itc.bills));
  check(itc.taxableValue === 20000, 'ITC taxable value is 20,000', String(itc.taxableValue));
  check(itc.totalInputTax === 3600, 'ITC input tax is 3,600', String(itc.totalInputTax));
  check(itc.claimableTax === 3600, 'All of it is claimable', String(itc.claimableTax));

  // 5. Ledger reflects the input credit and the payable
  const tb = await getTrialBalance(orgId, '2026-04-01', '2027-03-31');
  check(tb.isBalanced, 'Trial balance balanced after purchases');
  const inputGst = tb.rows.find((r) => r.code === '1400');
  check(Number(inputGst?.balance) === 3600, 'Input GST credit shows 3,600', String(inputGst?.balance));
  const payable = tb.rows.find((r) => r.code === '2100');
  check(Number(payable?.balance) === 23600, 'Accounts payable shows 23,600', String(payable?.balance));

  // 6. Pay one bill in full
  const paid = await recordVendorPayment(orgId, {
    purchaseBillId: localBill.id,
    amount: 11800,
    paymentMethod: 'NEFT',
    transactionReference: 'UTR-1',
    paidAt: '2026-11-07',
  });
  check(paid.outstanding === 0, 'Bill fully settled', String(paid.outstanding));
  const tb2 = await getTrialBalance(orgId, '2026-04-01', '2027-03-31');
  const payable2 = tb2.rows.find((r) => r.code === '2100');
  check(Number(payable2?.balance) === 11800, 'Payable drops to 11,800 after payment', String(payable2?.balance));
  const bills = await listPurchaseBills(orgId);
  check(bills.find((b) => b.id === localBill.id)?.status === 'PAID', 'Bill status becomes PAID');

  // 7. Over-payment is refused
  let refused = false;
  try {
    await recordVendorPayment(orgId, { purchaseBillId: localBill.id, amount: 500 });
  } catch {
    refused = true;
  }
  check(refused, 'Over-payment on a settled bill is refused');

  // 8. Expense with claimable GST
  const expense = await createExpense(orgId, {
    category: 'RENT',
    vendorName: 'Landlord',
    amount: 11800,
    gstAmount: 1800,
    isItcClaimable: true,
    paymentMode: 'BANK',
    expenseDate: '2026-11-08',
  });
  check(Boolean(expense.journal_entry_id), 'Expense posted a journal entry');
  const breakdown = await getExpenseBreakdown(orgId, '2026-11-01', '2026-11-30');
  check(breakdown[0]?.category === 'RENT' && breakdown[0]?.grossAmount === 11800, 'Expense breakdown shows rent 11,800', JSON.stringify(breakdown[0]));

  // 9. P&L includes the expense
  const pnl = await getProfitAndLoss(orgId, '2026-04-01', '2027-03-31');
  check(pnl.totalExpenses >= 10000, 'P&L shows the rent expense', String(pnl.totalExpenses));

  // 10. e-Invoice without a GSP is honest: MANUAL, never a fake IRN
  const invoice = await BooksService.createInvoice(orgId, {
    customerName: 'Bhopal Distributors',
    customerGstin: '23AAACB1234C1ZX',
    placeOfSupply: '23',
    invoiceDate: '2026-11-10',
    items: [{ description: 'Consulting', qty: 1, unitPrice: 10000 }],
  } as any);
  const payload = await buildIrpPayload(orgId, invoice.id);
  check(payload?.DocDtls?.Typ === 'INV', 'IRP payload builds with the invoice document type');
  check(Array.isArray(payload?.ItemList) && payload.ItemList.length === 1, 'IRP payload carries the item list');
  check(payload?.ValDtls?.TotInvVal === 11800, 'IRP payload total is 11,800', String(payload?.ValDtls?.TotInvVal));

  const attempt = await generateEInvoice(orgId, invoice.id);
  check(attempt.status === 'MANUAL', 'Without GSP credentials the attempt is MANUAL, not a fake success', attempt.status);
  check(attempt.irn === null, 'No IRN is invented');

  console.log(`\n${pass} passed, ${fail} failed`);
  await db.close();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((err) => { console.error('HARNESS ERROR:', err); process.exit(2); });
