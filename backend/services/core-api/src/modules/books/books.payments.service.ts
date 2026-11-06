/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Payment Receipts & Settlement Ledger Service
 */

import { db } from '../../core/db/pool';
import type { BooksInvoice, BooksPayment, RecordPaymentInput } from './books.types';

export class BooksPaymentsService {
  public static async listPayments(
    orgId: string,
    invoiceId?: string
  ): Promise<{ total: number; payments: BooksPayment[] }> {
    let sql = `
      SELECT p.*, i.invoice_number, i.customer_name
      FROM books_payments p
      JOIN books_invoices i ON p.invoice_id = i.id
      WHERE p.org_id = $1 AND i.is_deleted = FALSE
    `;
    const params: any[] = [orgId];

    if (invoiceId) {
      sql += ' AND (p.invoice_id::text = $2 OR i.invoice_number = $2)';
      params.push(invoiceId);
    }

    sql += ' ORDER BY p.created_at DESC';

    const res = await db.query(sql, params);
    return {
      total: res.rows.length,
      payments: res.rows as BooksPayment[],
    };
  }

  public static async recordPayment(
    orgId: string,
    invoiceId: string,
    input: RecordPaymentInput
  ): Promise<{ payment: BooksPayment; invoice: BooksInvoice }> {
    const invRes = await db.query(
      `SELECT * FROM books_invoices
       WHERE org_id = $1 AND (id::text = $2::text OR invoice_number = $2::text) AND is_deleted = FALSE`,
      [orgId, invoiceId]
    );

    if (invRes.rows.length === 0) {
      throw new Error('Invoice not found or has been soft-deleted');
    }

    const invoice = invRes.rows[0] as BooksInvoice;
    const paymentAmount = Number(input.amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      throw new Error('Payment amount must be greater than zero');
    }

    const currentPaid = Number(invoice.paid_amount || 0);
    const subtotal = Number(invoice.subtotal_amount || invoice.total_amount || 0);
    const tax = Number(invoice.tax_amount || 0);
    const grandTotal = subtotal + tax;
    const newPaid = Number((currentPaid + paymentAmount).toFixed(2));
    const newStatus = newPaid >= grandTotal ? 'PAID' : 'PARTIALLY_PAID';

    const receiptNumber =
      input.receiptNumber?.trim() ||
      `RCP-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
    const txRef =
      input.transactionReference?.trim() ||
      `TXN-${Date.now().toString().slice(-8)}`;

    const result = await db.transaction(async (q) => {
      const payRes = await q(
        `INSERT INTO books_payments (
          org_id, invoice_id, amount, currency, payment_method,
          transaction_reference, receipt_number, notes, status, paid_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          orgId,
          invoice.id,
          paymentAmount,
          'INR',
          input.paymentMethod.trim(),
          txRef,
          receiptNumber,
          input.notes?.trim() || null,
          'COMPLETED',
          input.paidAt ? new Date(input.paidAt) : new Date(),
        ]
      );

      const updInvRes = await q(
        `UPDATE books_invoices
         SET paid_amount = $1,
             status = $2::text,
             paid_at = CASE WHEN $2::text = 'PAID' THEN COALESCE(paid_at, CURRENT_TIMESTAMP) ELSE paid_at END,
             payment_method = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $4 AND id = $5
         RETURNING *`,
        [newPaid, newStatus, input.paymentMethod.trim(), orgId, invoice.id]
      );

      return {
        payment: payRes.rows[0] as BooksPayment,
        invoice: updInvRes.rows[0] as BooksInvoice,
      };
    });

    return result;
  }
}
