/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Best-effort Core GST receipt writer for paid subscriptions and one-time products.
 * Never throws so webhook or checkout finalization cannot be blocked by invoicing.
 */

import { createHash } from 'node:crypto';
import { db } from '../../core/db/pool';

const GST_RATE = 0.18;

export interface BillingReceiptInput {
  userId?: string | null;
  orgId?: string | null;
  sourceModule: 'astrology_subscription' | 'astrology_report';
  sourceRefId: string;
  itemName: string;
  amountPaise: number;
  currency?: string;
  paymentMethod: 'RAZORPAY' | 'ZOHO_PAYMENTS';
}

export async function recordBillingReceipt(input: BillingReceiptInput): Promise<void> {
  try {
    let orgId = input.orgId || null;
    let customerName = 'NASVEN User';
    let customerEmail: string | null = null;

    if (input.userId) {
      const userRes = await db.query<{ full_name: string; email: string }>(
        'SELECT full_name, email FROM users WHERE id = $1 LIMIT 1',
        [input.userId]
      );
      if (userRes.rows[0]) {
        customerName = userRes.rows[0].full_name || customerName;
        customerEmail = userRes.rows[0].email || null;
      }
      if (!orgId) {
        const memRes = await db.query<{ org_id: string }>(
          `SELECT org_id FROM organization_members
            WHERE user_id = $1 AND is_active = TRUE
            ORDER BY joined_at ASC LIMIT 1`,
          [input.userId]
        );
        orgId = memRes.rows[0]?.org_id || null;
      }
    }

    if (!orgId) {
      // Never drop a GST receipt silently — log so finance can chase it up.
      console.warn(
        '[PAYMENTS] Billing receipt skipped: no org resolved for user',
        input.userId,
        'source',
        input.sourceModule,
        input.sourceRefId
      );
      return;
    }

    const totalRupees = Number((input.amountPaise / 100).toFixed(2));
    const baseRupees = Number((totalRupees / (1 + GST_RATE)).toFixed(2));
    const taxRupees = Number((totalRupees - baseRupees).toFixed(2));
    // Deterministic per source row: a retried verify/webhook re-uses the same
    // invoice number, so ON CONFLICT really dedupes. A random/timestamp ref
    // here minted a fresh GST invoice on every replay. When the caller ref
    // is missing (or strips to nothing), fall back to a hash of the stable
    // payment fields so retries still dedupe instead of colliding on ''.
    const callerRef = (input.sourceRefId || '').trim();
    const strippedRef = callerRef.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const refKey =
      strippedRef ||
      createHash('sha256')
        .update(`${orgId}|${input.sourceModule}|${input.userId ?? ''}|${input.amountPaise}|${input.itemName}`)
        .digest('hex')
        .slice(0, 32)
        .toUpperCase();
    const sourceRefId = callerRef || refKey;
    const kind = input.sourceModule === 'astrology_subscription' ? 'SUB' : 'RPT';
    const invoiceNumber = `INV-${kind}-${refKey}`.slice(0, 80);

    await db.query(
      `INSERT INTO billing_invoices (
         org_id, invoice_number, customer_name, customer_email,
         subtotal_amount, tax_amount, total_amount, paid_amount, currency,
         status, line_items, source_module, source_ref_id, payment_method, paid_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, 'PAID', $9::jsonb, $10, $11, $12, CURRENT_TIMESTAMP)
       ON CONFLICT (org_id, invoice_number) DO NOTHING`,
      [
        orgId,
        invoiceNumber,
        customerName,
        customerEmail,
        baseRupees,
        taxRupees,
        totalRupees,
        input.currency || 'INR',
        JSON.stringify([{ description: input.itemName, quantity: 1, rate: baseRupees, tax: taxRupees, total: totalRupees }]),
        input.sourceModule,
        sourceRefId.slice(0, 100),
        input.paymentMethod,
      ]
    );
  } catch (error) {
    console.warn('[PAYMENTS] Billing receipt log skipped:', (error as Error).message);
  }
}
