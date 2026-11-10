/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Purchase Bills, Input Tax Credit and the Purchase Register
 *
 * The mirror image of an invoice: here the organisation is the buyer, so the
 * vendor's state decides CGST+SGST vs IGST, and the tax becomes an ASSET
 * (Input GST Credit) instead of a liability.
 *
 *   Dr Purchases / Cost of Goods Sold   (taxable value)
 *   Dr Input GST Credit                 (CGST + SGST or IGST)
 *   Cr Accounts Payable                 (bill total)
 */

import { db } from '../../core/db/pool';
import { computeInvoiceTotals, round2, type GstLineInput } from './books.gst';
import { ACCOUNT_CODES, postEntry, withTransaction } from './books.ledger.service';
import { allocateNumber, type QueryFn } from './books.series.service';
import { getOrgGstProfile } from './books.contact-resolver';
import { ensureSystemAccounts } from './books.accounts.service';

export interface PurchaseBillInput {
  vendorId?: string;
  vendorName: string;
  vendorGstin?: string;
  billNumber: string;
  billDate?: string;
  dueDate?: string;
  placeOfSupply?: string;
  isReverseCharge?: boolean;
  itcEligible?: boolean;
  items: GstLineInput[];
  notes?: string;
}

export interface PurchaseBillRow {
  id: string;
  bill_number: string;
  bill_date: string;
  vendor_name: string;
  vendor_gstin: string | null;
  taxable_amount: string | number;
  cgst_amount: string | number;
  sgst_amount: string | number;
  igst_amount: string | number;
  total_amount: string | number;
  paid_amount: string | number;
  status: string;
  journal_entry_id: string | null;
}

/**
 * Creates a purchase bill, allocates its internal number and posts the input
 * tax credit in the same transaction.
 */
export async function createPurchaseBill(
  orgId: string,
  input: PurchaseBillInput
): Promise<PurchaseBillRow> {
  const billNumber = String(input.billNumber || '').trim();
  const vendorName = String(input.vendorName || '').trim();
  if (!billNumber) throw new Error('PURCHASE_INVALID: billNumber is required');
  if (!vendorName) throw new Error('PURCHASE_INVALID: vendorName is required');
  if (!input.items || input.items.length === 0) {
    throw new Error('PURCHASE_INVALID: at least one line item is required');
  }

  // The ledger needs its chart of accounts before anything can be posted.
  await ensureSystemAccounts(orgId);

  const profile = await getOrgGstProfile(orgId);
  // Buyer side: our own state is the place of supply; the vendor is the seller.
  const placeOfSupply = input.placeOfSupply?.trim() || profile.stateCode || null;
  const vendorState = input.vendorGstin ? input.vendorGstin.trim().slice(0, 2) : null;

  const totals = computeInvoiceTotals(input.items, {
    sellerStateCode: vendorState,
    placeOfSupply,
  });

  const billDate = input.billDate || new Date().toISOString().slice(0, 10);

  return withTransaction(async (q: QueryFn) => {
    const internal = await allocateNumber(q, orgId, {
      docType: 'PURCHASE',
      date: billDate,
      gstin: profile.gstin,
    });

    const res = await q(
      `INSERT INTO books_purchase_bills (
         org_id, bill_number, internal_number, bill_date, due_date, vendor_id, vendor_name,
         vendor_gstin, place_of_supply, taxable_amount, cgst_amount, sgst_amount, igst_amount,
         total_amount, status, line_items, is_reverse_charge, itc_eligible
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'UNPAID',$15::jsonb,$16,$17)
       RETURNING *`,
      [
        orgId,
        billNumber,
        internal.number,
        billDate,
        input.dueDate || null,
        input.vendorId || null,
        vendorName,
        input.vendorGstin?.trim()?.toUpperCase() || null,
        placeOfSupply,
        totals.taxableAmount,
        totals.cgstAmount,
        totals.sgstAmount,
        totals.igstAmount,
        totals.totalAmount,
        JSON.stringify(totals.lines),
        Boolean(input.isReverseCharge),
        input.itcEligible !== false,
      ]
    );
    const bill = res.rows[0];

    const inputTax = round2(totals.cgstAmount + totals.sgstAmount + totals.igstAmount);
    const itcEligible = input.itcEligible !== false;
    const lines = [
      {
        accountCode: ACCOUNT_CODES.COGS,
        debit: totals.taxableAmount,
        note: `Purchase ${billNumber}`,
      },
      {
        accountCode: ACCOUNT_CODES.ACCOUNTS_PAYABLE,
        credit: totals.totalAmount,
        note: `Payable to ${vendorName}`,
      },
    ];
    if (inputTax > 0) {
      lines.push({
        // Ineligible ITC is capitalised into the expense instead of being claimed.
        accountCode: itcEligible ? ACCOUNT_CODES.INPUT_GST : ACCOUNT_CODES.COGS,
        debit: inputTax,
        note: itcEligible ? 'Input tax credit' : 'GST not claimable',
      } as (typeof lines)[number]);
    }

    const entry = await postEntry(q, orgId, {
      date: billDate,
      narration: `Purchase bill ${billNumber} from ${vendorName}`,
      sourceModule: 'PURCHASE',
      sourceRefId: bill.id,
      lines,
    });

    await q(
      `UPDATE books_purchase_bills SET journal_entry_id = $1 WHERE org_id = $2 AND id = $3`,
      [entry.id, orgId, bill.id]
    );

    return { ...bill, journal_entry_id: entry.id } as PurchaseBillRow;
  });
}

export async function listPurchaseBills(
  orgId: string,
  filters: { status?: string; from?: string; to?: string } = {}
): Promise<PurchaseBillRow[]> {
  const params: any[] = [orgId];
  let sql = `SELECT * FROM books_purchase_bills WHERE org_id = $1 AND is_deleted = FALSE`;
  if (filters.status) {
    params.push(filters.status);
    sql += ` AND status = $${params.length}`;
  }
  if (filters.from) {
    params.push(filters.from);
    sql += ` AND bill_date >= $${params.length}::date`;
  }
  if (filters.to) {
    params.push(filters.to);
    sql += ` AND bill_date <= $${params.length}::date`;
  }
  sql += ` ORDER BY bill_date DESC, created_at DESC LIMIT 300`;
  const res = await db.query(sql, params);
  return res.rows as PurchaseBillRow[];
}

export interface ItcSummary {
  period: { from: string; to: string };
  bills: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalInputTax: number;
  claimableTax: number;
  ineligibleTax: number;
}

/** Input tax credit summary for a period — the data a GSTR-2B reconciliation needs. */
export async function getItcSummary(
  orgId: string,
  from: string,
  to: string
): Promise<ItcSummary> {
  const res = await db.query(
    `SELECT COUNT(*)::int AS bills,
            COALESCE(SUM(taxable_amount), 0)::numeric AS taxable,
            COALESCE(SUM(cgst_amount), 0)::numeric AS cgst,
            COALESCE(SUM(sgst_amount), 0)::numeric AS sgst,
            COALESCE(SUM(igst_amount), 0)::numeric AS igst,
            COALESCE(SUM(CASE WHEN itc_eligible THEN cgst_amount + sgst_amount + igst_amount ELSE 0 END), 0)::numeric AS claimable,
            COALESCE(SUM(CASE WHEN itc_eligible THEN 0 ELSE cgst_amount + sgst_amount + igst_amount END), 0)::numeric AS ineligible
       FROM books_purchase_bills
      WHERE org_id = $1
        AND is_deleted = FALSE
        AND bill_date BETWEEN $2::date AND $3::date`,
    [orgId, from, to]
  );
  const row = res.rows[0] || {};
  const cgst = round2(Number(row.cgst || 0));
  const sgst = round2(Number(row.sgst || 0));
  const igst = round2(Number(row.igst || 0));

  return {
    period: { from, to },
    bills: Number(row.bills || 0),
    taxableValue: round2(Number(row.taxable || 0)),
    cgst,
    sgst,
    igst,
    totalInputTax: round2(cgst + sgst + igst),
    claimableTax: round2(Number(row.claimable || 0)),
    ineligibleTax: round2(Number(row.ineligible || 0)),
  };
}

export async function softDeletePurchaseBill(orgId: string, id: string): Promise<boolean> {
  const res = await db.query(
    `UPDATE books_purchase_bills
        SET is_deleted = TRUE, deleted_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id::text = $2 AND paid_amount = 0
      RETURNING id`,
    [orgId, id]
  );
  return res.rows.length > 0;
}
