/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Deals Conversion Controller — Sovereign Cross-Module Mesh (Rule 09)
 * 1-Click Conversion of Won Sales Deals to Official Books GST Invoices
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { BooksService } from '../books/books.service';
import { WebhooksService } from '../integrations/webhooks.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class CrmDealsConversionController {
  /**
   * Converts a CRM deal into an official Books GST invoice.
   * Updates deal status to CLOSED_WON and links invoice metadata.
   */
  public static async convertToInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const dealId = c.req.param('id');

    try {
      // 1. Fetch Deal and associated Contact
      const dealRes = await db.query(
        `SELECT d.*, c.first_name, c.last_name, c.email, c.phone
         FROM crm_deals d
         LEFT JOIN crm_contacts c ON d.contact_id = c.id
         WHERE d.org_id = $1 AND d.id = $2`,
        [orgId, dealId]
      );

      if (dealRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Deal not found' } }, 404);
      }

      const deal = dealRes.rows[0];
      const customerName = [deal.first_name, deal.last_name].filter(Boolean).join(' ') || deal.title;
      const amount = Number(deal.amount || 0);

      if (amount <= 0) {
        return c.json(
          { success: false, error: { code: 'INVALID_AMOUNT', message: 'Deal amount must be greater than zero to generate an invoice' } },
          400
        );
      }

      // 2. Create Books Invoice via Sovereign Cross-Module Mesh
      const dueDate = deal.expected_close_date || new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
      const invoice = await BooksService.createInvoice(orgId, {
        customerName,
        customerEmail: deal.email || undefined,
        customerPhone: deal.phone || undefined,
        dueDate,
        status: 'ISSUED',
        sourceModule: 'crm',
        sourceRefId: deal.id,
        notes: `Generated from CRM Deal #${deal.id.slice(0, 8)} (${deal.title}). ${deal.notes || ''}`.trim(),
        items: [
          {
            description: deal.title,
            qty: 1,
            unitPrice: amount,
            hsnCode: '998313',
          },
        ],
      });

      // 3. Update Deal to CLOSED_WON and record invoice metadata
      const existingCustom = deal.custom_fields && typeof deal.custom_fields === 'object' ? deal.custom_fields : {};
      const updatedCustom = {
        ...existingCustom,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoice_number,
        convertedAt: new Date().toISOString(),
      };

      const updatedDealRes = await db.query(
        `UPDATE crm_deals
         SET pipeline_stage = 'CLOSED_WON',
             custom_fields = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING *`,
        [orgId, dealId, JSON.stringify(updatedCustom)]
      );

      const wonDeal = updatedDealRes.rows[0];
      WebhooksService.dispatchWebhookEvent(orgId, 'deal.won', { deal: wonDeal, invoice }).catch(() => {});

      return c.json({
        success: true,
        data: {
          message: 'Deal successfully converted to Books Invoice',
          deal: wonDeal,
          invoice,
        },
      }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CONVERSION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
