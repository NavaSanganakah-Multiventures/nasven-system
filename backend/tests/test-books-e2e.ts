/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * END-TO-END TEST: Books double-entry core against a REAL PostgreSQL database
 *
 * This is the test that proves the ledger, not just the arithmetic:
 *   invoice -> journal entry -> trial balance -> receipt -> credit note -> P&L.
 *
 * RUN LOCALLY ONLY (never against production):
 *   NODE_ENV=production NASVEN_DB_PASSWORD=... PGHOST=127.0.0.1 \
 *   PGDATABASE=nasven_books_test PGUSER=nasven_user \
 *   npx tsx backend/tests/test-books-e2e.ts
 *
 * The script refuses to run unless PGDATABASE ends with '_test'.
 */

/**
 * Local end-to-end harness for the NASVEN Books double-entry core.
 * Runs the real services against a real PostgreSQL database.
 */



import { db } from '../services/core-api/src/core/db/pool';
import { BooksService } from '../services/core-api/src/modules/books/books.service';
import { createCreditNote } from '../services/core-api/src/modules/books/books.credit-notes.service';
import { createItem } from '../services/core-api/src/modules/books/books.items.service';
import { listAccounts } from '../services/core-api/src/modules/books/books.accounts.service';
import { withTransaction } from '../services/core-api/src/modules/books/books.ledger.service';
import { postPaymentEntry } from '../services/core-api/src/modules/books/books.posting.rules';
import {
  getBalanceSheet,
  getProfitAndLoss,
  getTrialBalance,
} from '../services/core-api/src/modules/books/books.financial-reports.service';

let pass = 0;
let fail = 0;

function check(condition: boolean, name: string, detail = '') {
  if (condition) {
    console.log(`[PASS] ${name}`);
    pass++;
  } else {
    console.error(`[FAIL] ${name} ${detail}`);
    fail++;
  }
}

async function main() {
  if (!String(process.env.PGDATABASE || '').endsWith('_test')) {
    console.error('Refusing to run: PGDATABASE must end with _test (this script writes data).');
    process.exit(2);
  }

  // Unique slug per run, so the test can be repeated on the same database.
  const runTag = Date.now().toString(36);
  const org = await db.query(
    `INSERT INTO organizations (name, slug, org_type)
     VALUES ('Rajgarh Traders', $1, 'BUSINESS') RETURNING id`,
    [`rajgarh-traders-e2e-${runTag}`]
  );
  const orgId = org.rows[0].id;
  console.log('org:', orgId);

  await db.query(
    `INSERT INTO books_org_gstins (org_id, gstin, legal_name, state_code, is_primary)
     VALUES ($1, '23AAMCN2157L1Z8', 'Rajgarh Traders', '23', TRUE)`,
    [orgId]
  );

  // 1. Chart of accounts is seeded on first use
  const accounts = await listAccounts(orgId);
  check(accounts.length === 15, 'Chart of accounts seeds 15 system heads', `got ${accounts.length}`);

  // 2. Item master drives HSN and rate
  await createItem(orgId, { name: 'Consulting', hsnSac: '998221', rate: 10000, gstRate: 18, isService: true });
  const item = await db.query(`SELECT hsn_sac, gst_rate FROM books_items WHERE org_id = $1`, [orgId]);
  check(item.rows[0].hsn_sac === '998221', 'Item master stores HSN/SAC');
  check(Number(item.rows[0].gst_rate) === 18, 'Item master stores the GST rate');

  // 3. Intra-state invoice: CGST + SGST, no IGST
  const local = await BooksService.createInvoice(orgId, {
    customerName: 'Bhopal Distributors',
    customerGstin: '23AAACB1234C1ZX',
    placeOfSupply: '23',
    invoiceDate: '2026-11-10',
    items: [{ description: 'Consulting', qty: 1, unitPrice: 10000 }],
  } as any);
  check(Number(local.cgst_amount) === 900, 'Intra-state invoice: CGST 9% = 900', String(local.cgst_amount));
  check(Number(local.sgst_amount) === 900, 'Intra-state invoice: SGST 9% = 900', String(local.sgst_amount));
  check(Number(local.igst_amount) === 0, 'Intra-state invoice: IGST is zero');
  check(Number(local.total_amount) + Number(local.tax_amount) === 11800, 'Intra-state invoice total is 11,800');
  check(Boolean(local.invoice_number?.startsWith('INV-')), 'Invoice number comes from the series', String(local.invoice_number));
  check(Boolean((local as any).journal_entry_id), 'Invoice posted a journal entry');

  // 4. Inter-state invoice: IGST only
  const remote = await BooksService.createInvoice(orgId, {
    customerName: 'Pune Systems',
    customerGstin: '27AAACB1234C1Z9',
    invoiceDate: '2026-11-10',
    items: [{ description: 'Consulting', qty: 2, unitPrice: 5000 }],
  } as any);
  check(Number(remote.igst_amount) === 1800, 'Inter-state invoice: IGST 18% = 1800', String(remote.igst_amount));
  check(Number(remote.cgst_amount) === 0 && Number(remote.sgst_amount) === 0, 'Inter-state invoice: no CGST/SGST');
  check(remote.place_of_supply === '27', 'Place of supply inferred from the GSTIN', String(remote.place_of_supply));

  // 5. The ledger must balance for every entry
  const unbalanced = await db.query(
    `SELECT entry_id FROM books_journal_lines GROUP BY entry_id HAVING SUM(debit) <> SUM(credit)`
  );
  check(unbalanced.rows.length === 0, 'Every journal entry balances to the paisa', `${unbalanced.rows.length} unbalanced`);

  // 6. Trial balance
  const tb = await getTrialBalance(orgId, '2026-04-01', '2027-03-31');
  check(tb.isBalanced, 'Trial balance is balanced', `DR ${tb.totalDebit} vs CR ${tb.totalCredit}`);
  const ar = tb.rows.find((row) => row.code === '1100');
  check(Number(ar?.balance) === 23600, 'Accounts receivable shows 23,600', String(ar?.balance));
  const sales = tb.rows.find((row) => row.code === '4000');
  check(Number(sales?.balance) === 20000, 'Sales revenue shows 20,000', String(sales?.balance));
  const gst = tb.rows.find((row) => row.code === '2200');
  check(Number(gst?.balance) === 3600, 'Output GST payable shows 3,600', String(gst?.balance));

  // 7. Profit and loss
  const pnl = await getProfitAndLoss(orgId, '2026-04-01', '2027-03-31');
  check(pnl.totalIncome === 20000, 'P&L total income is 20,000', String(pnl.totalIncome));
  check(pnl.netProfit === 20000, 'P&L net profit is 20,000', String(pnl.netProfit));

  // 8. Receipt: bank debit, receivable credit
  const payment = await db.query(
    `INSERT INTO books_payments (org_id, invoice_id, amount, payment_method, transaction_reference)
     VALUES ($1, $2, 11800, 'NEFT', 'E2E-REF-1') RETURNING id`,
    [orgId, local.id]
  );
  await withTransaction((q) =>
    postPaymentEntry(q, orgId, {
      id: payment.rows[0].id,
      invoice_id: local.id,
      amount: 11800,
      payment_method: 'NEFT',
      paid_at: '2026-11-10',
      receipt_number: 'RCPT-0001',
    })
  );
  const tb2 = await getTrialBalance(orgId, '2026-04-01', '2027-03-31');
  const ar2 = tb2.rows.find((row) => row.code === '1100');
  const bank = tb2.rows.find((row) => row.code === '1200');
  check(Number(ar2?.balance) === 11800, 'After receipt, receivable drops to 11,800', String(ar2?.balance));
  check(Number(bank?.balance) === 11800, 'Bank account shows 11,800', String(bank?.balance));
  check(tb2.isBalanced, 'Trial balance still balances after a receipt');

  // 9. Credit note reverses revenue and output GST
  const note = await createCreditNote(orgId, { invoiceId: remote.id, reason: 'Service cancelled', fullCredit: true });
  check(Boolean(note.note_number?.startsWith('CN-')), 'Credit note takes its own series', String(note.note_number));
  check(Boolean(note.journal_entry_id), 'Credit note posted a journal entry');
  const pnl2 = await getProfitAndLoss(orgId, '2026-04-01', '2027-03-31');
  check(pnl2.totalIncome === 10000, 'After the credit note, income falls to 10,000', String(pnl2.totalIncome));
  const tb3 = await getTrialBalance(orgId, '2026-04-01', '2027-03-31');
  const gst3 = tb3.rows.find((row) => row.code === '2200');
  check(Number(gst3?.balance) === 1800, 'After the credit note, output GST falls to 1,800', String(gst3?.balance));
  check(tb3.isBalanced, 'Trial balance still balances after a credit note');

  // 10. Balance sheet
  const sheet = await getBalanceSheet(orgId, '2027-03-31');
  check(sheet.isBalanced, 'Balance sheet balances', `A ${sheet.totalAssets} vs L+E ${sheet.totalLiabilities + sheet.totalEquity + sheet.retainedEarnings}`);

  // 11. Orphan invoices (migration verification query)
  const orphan = await db.query(
    `SELECT id FROM books_invoices WHERE is_deleted = FALSE AND journal_entry_id IS NULL`
  );
  check(orphan.rows.length === 0, 'No invoice exists without a journal entry', `${orphan.rows.length} orphans`);

  console.log(`\n${pass} passed, ${fail} failed`);
  await db.close();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('HARNESS ERROR:', err);
  process.exit(2);
});
