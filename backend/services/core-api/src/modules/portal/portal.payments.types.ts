/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Payments & Invoicing Types (P4) · Rule 12, Rule 16 §1
 */

export const PAYMENT_METHODS = ['UPI', 'BANK_TRANSFER', 'RAZORPAY', 'CASH'] as const;
export const PAYMENT_STATUSES = [
  'PENDING_VERIFICATION',
  'VERIFIED',
  'REJECTED',
  'REFUNDED',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface PortalPaymentRow {
  id: string;
  org_id: string;
  quote_id: string;
  request_id: string | null;
  amount_paise: string | number;
  gst_paise: string | number;
  total_paise: string | number;
  currency: string;
  payment_method: string;
  payment_reference: string | null;
  status: string;
  receipt_number: string | null;
  notes: string | null;
  rejection_reason: string | null;
  paid_at: string;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubmitPaymentInput {
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  notes?: string;
}

export function toPublicPayment(row: PortalPaymentRow) {
  return {
    id: row.id,
    orgId: row.org_id,
    quoteId: row.quote_id,
    requestId: row.request_id,
    amountPaise: Number(row.amount_paise) || 0,
    gstPaise: Number(row.gst_paise) || 0,
    totalPaise: Number(row.total_paise) || 0,
    currency: row.currency || 'INR',
    paymentMethod: row.payment_method,
    paymentReference: row.payment_reference,
    status: row.status,
    receiptNumber: row.receipt_number,
    notes: row.notes,
    rejectionReason: row.rejection_reason,
    paidAt: row.paid_at,
    verifiedAt: row.verified_at,
    createdAt: row.created_at,
  };
}
