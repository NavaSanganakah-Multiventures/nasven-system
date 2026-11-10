/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Telephony & Payment Recovery Controller
 * Rule 12 — Sub-250 lines modular controller | Rule 13 — Zero-Impact Extensibility
 */

import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { PlivoService } from '../marketplace/plivo.service';

export class BooksTelephonyController {
  /**
   * POST /api/v1/books/invoices/:id/send-reminder-sms
   * Dispatches a personalized payment reminder SMS via Plivo Telephony extension.
   */
  public static async callCustomer(c: Context) {
    const orgId = c.get('orgId');
    const user = c.get('user');
    const invoiceId = c.req.param('id');

    const invRes = await db.query(
      `SELECT * FROM books_invoices WHERE org_id = $1 AND id::text = $2 AND is_deleted = FALSE`,
      [orgId, invoiceId]
    );

    if (invRes.rows.length === 0) {
      return c.json({ success: false, error: 'Invoice not found' }, 404);
    }

    const invoice = invRes.rows[0];
    const customerPhone = invoice.customer_phone?.trim();
    if (!customerPhone) {
      return c.json({ success: false, error: 'Invoice recipient does not have a registered phone number' }, 400);
    }

    let body: any = {};
    try {
      body = await c.req.json();
    } catch {
      body = {};
    }

    const agentPhone = body.agentPhone?.trim() || user?.phone || '+919999999999';
    const greeting = body.greeting || `Connecting with customer ${invoice.customer_name} regarding invoice ${invoice.invoice_number}`;

    try {
      const callResult = await PlivoService.bridgeCall(orgId, user?.id || 'SYSTEM', {
        agentPhone,
        contactPhone: customerPhone,
        greeting,
        record: true,
        leadId: invoice.contact_id || undefined,
      });

      return c.json({
        success: true,
        message: 'Two-legged bridge call initiated via Plivo extension',
        callResult,
      });
    } catch (err: any) {
      return c.json({ success: false, error: err.message || 'Failed to initiate bridge call' }, 500);
    }
  }
}

