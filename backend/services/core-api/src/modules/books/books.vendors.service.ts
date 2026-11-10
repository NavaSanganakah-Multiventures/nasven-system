/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Vendor Master and Vendor Payments
 *
 * A purchase bill is only half of payables: money has to leave as well.
 * Settling a bill posts Dr Accounts Payable / Cr Bank (or Cash), so the
 * vendor ledger and the trial balance stay in step with reality.
 */

import { db } from '../../core/db/pool';
import { round2 } from './books.gst';
import { ACCOUNT_CODES, postEntry, withTransaction } from './books.ledger.service';
import type { QueryFn } from './books.series.service';

export interface Vendor {
  id: string;
  org_id: string;
  name: string;
  gstin: string | null;
  phone: string | null;
  email: string | null;
  address_line: string | null;
  state_code: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CreateVendorInput {
  name: string;
  gstin?: string;
  phone?: string;
  email?: string;
  addressLine?: string;
  stateCode?: string;
}

export async function listVendors(orgId: string, search?: string): Promise<Vendor[]> {
  const params: any[] = [orgId];
  let sql = `SELECT * FROM books_vendors WHERE org_id = $1 AND is_active = TRUE`;
  if (search?.trim()) {
    params.push(`%${search.trim()}%`);
    sql += ` AND (name ILIKE $2 OR gstin ILIKE $2)`;
  }
  sql += ` ORDER BY name ASC LIMIT 500`;
  const res = await db.query(sql, params);
  return res.rows as Vendor[];
}

export async function createVendor(orgId: string, input: CreateVendorInput): Promise<Vendor> {
  const name = String(input.name || '').trim();
  if (!name) throw new Error('VENDOR_INVALID: name is required');

  const res = await db.query(
    `INSERT INTO books_vendors (org_id, name, gstin, phone, email, address_line, state_code)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      orgId,
      name,
      input.gstin?.trim()?.toUpperCase() || null,
      input.phone?.trim() || null,
      input.email?.trim() || null,
      input.addressLine?.trim() || null,
      input.stateCode?.trim() || null,
    ]
  );
  return res.rows[0] as Vendor;
}

export async function deactivateVendor(orgId: string, id: string): Promise<boolean> {
  const res = await db.query(
    `UPDATE books_vendors SET is_active = FALSE WHERE org_id = $1 AND id::text = $2 RETURNING id`,
    [orgId, id]
  );
  return res.rows.length > 0;
}

export interface VendorPaymentInput {
  purchaseBillId: string;
  amount: number;
  paymentMethod?: string;
  transactionReference?: string;
  paidAt?: string;
  notes?: string;
}

/**
 * Records a payment against a purchase bill and reverses the payable.
 * Must run inside withTransaction() so the bill and the ledger move together.
 */
export async function payPurchaseBill(
  q: QueryFn,
  orgId: string,
  input: VendorPaymentInput
): Promise<{ paymentId: string; entryId: string; outstanding: number }> {
  const amount = round2(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('VENDOR_PAYMENT_INVALID: amount must be greater than zero');
  }

  const billRes = await q(
    `SELECT id, bill_number, vendor_id, vendor_name, total_amount, paid_amount, status
       FROM books_purchase_bills
      WHERE org_id = $1 AND id::text = $2 AND is_deleted = FALSE
      LIMIT 1`,
    [orgId, input.purchaseBillId]
  );
  if (billRes.rows.length === 0) {
    throw new Error('VENDOR_PAYMENT_INVALID: purchase bill not found for this organisation');
  }
  const bill = billRes.rows[0];
  const outstanding = round2(Number(bill.total_amount) - Number(bill.paid_amount));
  if (amount > outstanding) {
    throw new Error(
      `VENDOR_PAYMENT_INVALID: payment ${amount} exceeds the outstanding ${outstanding} on ${bill.bill_number}`
    );
  }

  const paymentRes = await q(
    `INSERT INTO books_vendor_payments
       (org_id, vendor_id, purchase_bill_id, amount, payment_method, transaction_reference, paid_at, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      orgId,
      bill.vendor_id,
      bill.id,
      amount,
      input.paymentMethod || 'NEFT',
      input.transactionReference?.trim() || null,
      input.paidAt || new Date().toISOString(),
      input.notes?.slice(0, 300) || null,
    ]
  );
  const paymentId = paymentRes.rows[0].id;

  const isCash = String(input.paymentMethod || '').toUpperCase() === 'CASH';
  const entry = await postEntry(q, orgId, {
    date: input.paidAt || null,
    narration: `Payment against ${bill.bill_number}`,
    sourceModule: 'PURCHASE_PAYMENT',
    sourceRefId: paymentId,
    lines: [
      {
        accountCode: ACCOUNT_CODES.ACCOUNTS_PAYABLE,
        debit: amount,
        note: `Payable settled for ${bill.bill_number}`,
      },
      {
        accountCode: isCash ? ACCOUNT_CODES.CASH : ACCOUNT_CODES.BANK,
        credit: amount,
        note: 'Money paid out',
      },
    ],
  });

  const newPaid = round2(Number(bill.paid_amount) + amount);
  const status = newPaid >= round2(Number(bill.total_amount)) ? 'PAID' : 'PARTIAL';

  await q(
    `UPDATE books_purchase_bills
        SET paid_amount = $1, status = $2
      WHERE org_id = $3 AND id = $4`,
    [newPaid, status, orgId, bill.id]
  );
  await q(
    `UPDATE books_vendor_payments SET journal_entry_id = $1 WHERE id = $2 AND org_id = $3`,
    [entry.id, paymentId, orgId]
  );

  return { paymentId, entryId: entry.id, outstanding: round2(Number(bill.total_amount) - newPaid) };
}

export async function recordVendorPayment(orgId: string, input: VendorPaymentInput) {
  return withTransaction((q) => payPurchaseBill(q, orgId, input));
}

export async function listVendorPayments(orgId: string, limit = 100) {
  const res = await db.query(
    `SELECT vp.*, pb.bill_number
       FROM books_vendor_payments vp
       LEFT JOIN books_purchase_bills pb ON pb.id = vp.purchase_bill_id
      WHERE vp.org_id = $1
      ORDER BY vp.paid_at DESC
      LIMIT $2`,
    [orgId, Math.min(Number(limit) || 100, 200)]
  );
  return res.rows;
}
