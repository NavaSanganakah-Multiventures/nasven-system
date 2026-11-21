/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Payments Service (P4) · Rule 12, Rule 16
 */

import { db } from '../../core/db/pool';
import { PortalAuditService } from './portal.audit.service';
import {
  PortalPaymentRow,
  SubmitPaymentInput,
  toPublicPayment,
} from './portal.payments.types';

export class PortalPaymentsService {
  public static async submitPayment(
    orgId: string,
    userId: string,
    quoteId: string,
    input: SubmitPaymentInput
  ) {
    // 1. Fetch quote details & verify it belongs to this org
    const quoteRes = await db.query(
      `SELECT q.id, q.org_id, q.request_id, q.amount_paise, q.gst_percent, q.status
       FROM portal_quotes q
       WHERE q.id = $1 AND q.org_id = $2`,
      [quoteId, orgId]
    );

    if (quoteRes.rows.length === 0) {
      throw new Error('Quote not found or does not belong to this organization');
    }

    const quote = quoteRes.rows[0];
    if (quote.status !== 'ACCEPTED') {
      throw new Error(`Only an ACCEPTED quote can be paid (current status: ${quote.status})`);
    }

    // 2. Guard against duplicate verified payments
    const existingPayment = await db.query(
      `SELECT id, status FROM portal_payments WHERE org_id = $1 AND quote_id = $2 AND status = 'VERIFIED'`,
      [orgId, quoteId]
    );
    if (existingPayment.rows.length > 0) {
      throw new Error('This quote already has a verified payment on record');
    }

    const amountPaise = Number(quote.amount_paise) || 0;
    const gstPercent = Number(quote.gst_percent) || 0;
    const gstPaise = Math.round((amountPaise * gstPercent) / 100);
    const totalPaise = amountPaise + gstPaise;

    const res = await db.query<PortalPaymentRow>(
      `INSERT INTO portal_payments (
        org_id, quote_id, request_id, amount_paise, gst_paise, total_paise,
        currency, payment_method, payment_reference, status, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, 'INR', $7, $8, 'PENDING_VERIFICATION', $9)
      RETURNING *`,
      [
        orgId,
        quoteId,
        quote.request_id || null,
        amountPaise,
        gstPaise,
        totalPaise,
        input.paymentMethod || 'BANK_TRANSFER',
        input.paymentReference?.trim() || null,
        input.notes?.trim() || null,
      ]
    );

    const payment = res.rows[0];

    await PortalAuditService.record({
      orgId,
      actor: userId,
      actorType: 'HUMAN',
      action: 'PORTAL_PAYMENT_SUBMITTED',
      target: `payment:${payment.id}`,
      meta: { quoteId, totalPaise, method: input.paymentMethod },
    });

    return toPublicPayment(payment);
  }

  public static async listPayments(orgId: string, isSuperAdmin = false) {
    let query = `SELECT * FROM portal_payments`;
    const params: any[] = [];

    if (!isSuperAdmin) {
      query += ` WHERE org_id = $1`;
      params.push(orgId);
    }
    query += ` ORDER BY created_at DESC LIMIT 100`;

    const res = await db.query<PortalPaymentRow>(query, params);
    return res.rows.map(toPublicPayment);
  }

  public static async listPaymentsForQuote(orgId: string, quoteId: string) {
    const res = await db.query<PortalPaymentRow>(
      `SELECT * FROM portal_payments WHERE org_id = $1 AND quote_id = $2 ORDER BY created_at DESC`,
      [orgId, quoteId]
    );
    return res.rows.map(toPublicPayment);
  }

  public static async getPayment(orgId: string, paymentId: string, isSuperAdmin = false) {
    let query = `SELECT * FROM portal_payments WHERE id = $1`;
    const params: any[] = [paymentId];

    if (!isSuperAdmin) {
      query += ` AND org_id = $2`;
      params.push(orgId);
    }

    const res = await db.query<PortalPaymentRow>(query, params);
    if (res.rows.length === 0) return null;
    return toPublicPayment(res.rows[0]);
  }

  public static async verifyPayment(paymentId: string, superadminUserId: string) {
    const check = await db.query<PortalPaymentRow>(
      `SELECT * FROM portal_payments WHERE id = $1`,
      [paymentId]
    );
    if (check.rows.length === 0) throw new Error('Payment record not found');

    const payment = check.rows[0];
    if (payment.status !== 'PENDING_VERIFICATION') {
      throw new Error(`Only a PENDING_VERIFICATION payment can be verified (current status: ${payment.status})`);
    }

    const now = new Date();
    const yyyymm = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const countRes = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM portal_payments WHERE receipt_number LIKE $1`,
      [`REC-NASVEN-${yyyymm}-%`]
    );
    const seq = String(Number(countRes.rows[0]?.count || 0) + 1).padStart(4, '0');
    const suffix = paymentId.replace(/-/g, '').slice(0, 4).toUpperCase();
    const receiptNumber = `REC-NASVEN-${yyyymm}-${seq}-${suffix}`;

    const res = await db.query<PortalPaymentRow>(
      `UPDATE portal_payments
       SET status = 'VERIFIED',
           receipt_number = $1,
           verified_at = CURRENT_TIMESTAMP,
           verified_by = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [receiptNumber, superadminUserId, paymentId]
    );

    const verified = res.rows[0];

    await PortalAuditService.record({
      orgId: verified.org_id,
      actor: superadminUserId,
      actorType: 'HUMAN',
      action: 'PORTAL_PAYMENT_VERIFIED',
      target: `payment:${paymentId}`,
      meta: { receiptNumber, totalPaise: Number(verified.total_paise) },
    });

    return toPublicPayment(verified);
  }

  public static async rejectPayment(paymentId: string, superadminUserId: string, reason: string) {
    const check = await db.query<PortalPaymentRow>(
      `SELECT * FROM portal_payments WHERE id = $1`,
      [paymentId]
    );
    if (check.rows.length === 0) throw new Error('Payment record not found');

    const payment = check.rows[0];
    if (payment.status === 'VERIFIED') throw new Error('Cannot reject a verified payment');

    const res = await db.query<PortalPaymentRow>(
      `UPDATE portal_payments
       SET status = 'REJECTED',
           rejection_reason = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [reason, paymentId]
    );

    const rejected = res.rows[0];

    await PortalAuditService.record({
      orgId: rejected.org_id,
      actor: superadminUserId,
      actorType: 'HUMAN',
      action: 'PORTAL_PAYMENT_REJECTED',
      target: `payment:${paymentId}`,
      meta: { reason },
    });

    return toPublicPayment(rejected);
  }
}
