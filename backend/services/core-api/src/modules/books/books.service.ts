/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Service Layer (Direct PostgreSQL Pool)
 */

import { db } from '../../core/db/pool';
import { WebhooksService } from '../integrations/webhooks.service';
import type {
  BooksInvoice,
  CreateInvoiceInput,
  UpdateInvoiceStatusInput,
  InvoiceFilters,
} from './books.types';

export class BooksService {
  public static async listInvoices(
    orgId: string,
    filters?: InvoiceFilters
  ): Promise<{ total: number; invoices: BooksInvoice[] }> {
    let sql = `
      SELECT * FROM books_invoices
      WHERE org_id = $1 AND is_deleted = FALSE
    `;
    const params: any[] = [orgId];
    let pIdx = 2;

    if (filters?.status) {
      sql += ` AND status = $${pIdx++}`;
      params.push(filters.status);
    }

    if (filters?.sourceModule) {
      sql += ` AND source_module ILIKE $${pIdx++}`;
      params.push(filters.sourceModule);
    }

    if (filters?.q) {
      sql += ` AND (customer_name ILIKE $${pIdx} OR invoice_number ILIKE $${pIdx})`;
      params.push(`%${filters.q}%`);
      pIdx++;
    }

    const limit = Math.min(Number(filters?.limit || 50), 100);
    const offset = Math.max(Number(filters?.offset || 0), 0);

    const countSql = sql.replace('SELECT *', 'SELECT count(*)');
    const countRes = await db.query(countSql, params);

    sql += ` ORDER BY created_at DESC LIMIT $${pIdx++} OFFSET $${pIdx++}`;
    params.push(limit, offset);

    const res = await db.query(sql, params);
    return {
      total: Number(countRes.rows[0]?.count || 0),
      invoices: res.rows as BooksInvoice[],
    };
  }

  public static async getInvoice(
    orgId: string,
    id: string
  ): Promise<BooksInvoice | null> {
    const res = await db.query(
      `SELECT * FROM books_invoices
       WHERE org_id = $1 AND (id::text = $2 OR invoice_number = $2)`,
      [orgId, id]
    );
    if (res.rows.length === 0) return null;
    return res.rows[0] as BooksInvoice;
  }

  public static async createInvoice(
    orgId: string,
    input: CreateInvoiceInput
  ): Promise<BooksInvoice> {
    const items = input.items || [];
    const subtotal = items.reduce(
      (sum, it) => sum + Number(it.qty || 1) * Number(it.unitPrice || 0),
      0
    );
    const tax = Number((subtotal * 0.18).toFixed(2));
    const grandTotal = Number((subtotal + tax).toFixed(2));
    const invoiceNumber =
      input.invoiceNumber?.trim() ||
      `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;

    // Resolve or auto-upsert CRM Contact for Sovereign Mesh Sync (Rule 09)
    let contactId = input.contactId || null;
    if (!contactId) {
      const email = input.customerEmail?.trim() || null;
      const phone = input.customerPhone?.trim() || null;
      if (email || phone) {
        const existing = await db.query(
          `SELECT id FROM crm_contacts
           WHERE org_id = $1 AND (
             ($2::text IS NOT NULL AND LOWER(email) = LOWER($2))
             OR ($3::text IS NOT NULL AND phone = $3)
           ) LIMIT 1`,
          [orgId, email, phone]
        );
        if (existing.rows.length > 0) {
          contactId = existing.rows[0].id;
        }
      }
      if (!contactId && input.customerName.trim()) {
        const parts = input.customerName.trim().split(' ');
        const firstName = parts[0] || 'Customer';
        const lastName = parts.slice(1).join(' ') || null;
        const newContact = await db.query(
          `INSERT INTO crm_contacts (
             org_id, first_name, last_name, email, phone, lead_status, custom_fields
           ) VALUES ($1, $2, $3, $4, $5, 'QUALIFIED', $6::jsonb)
           RETURNING id`,
          [
            orgId,
            firstName,
            lastName,
            email,
            phone,
            JSON.stringify({ source: 'BOOKS_INVOICE' }),
          ]
        );
        if (newContact.rows.length > 0) {
          contactId = newContact.rows[0].id;
        }
      }
    }

    const res = await db.query(
      `INSERT INTO books_invoices (
        org_id, contact_id, invoice_number, customer_name, customer_gstin,
        customer_email, customer_phone, billing_address, due_date,
        subtotal_amount, total_amount, tax_amount, status,
        line_items, notes, terms, source_module, source_ref_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *`,
      [
        orgId,
        contactId,
        invoiceNumber,
        input.customerName.trim(),
        input.customerGstin?.trim() || null,
        input.customerEmail?.trim() || null,
        input.customerPhone?.trim() || null,
        input.billingAddress?.trim() || null,
        input.dueDate || null,
        subtotal,
        subtotal,
        tax,
        input.status || 'ISSUED',
        JSON.stringify(items),
        input.notes || null,
        input.terms || null,
        input.sourceModule || 'MANUAL',
        input.sourceRefId || null,
      ]
    );

    const invoice = res.rows[0] as BooksInvoice;
    WebhooksService.dispatchWebhookEvent(orgId, 'invoice.created', invoice).catch(() => {});
    return invoice;
  }

  public static async updateInvoiceStatus(
    orgId: string,
    id: string,
    input: UpdateInvoiceStatusInput
  ): Promise<BooksInvoice | null> {
    const isPaid = input.status === 'PAID';
    const res = await db.query(
      `UPDATE books_invoices
       SET status = $1::varchar,
           paid_at = CASE WHEN $1::varchar = 'PAID' THEN COALESCE(paid_at, CURRENT_TIMESTAMP) ELSE NULL END,
           payment_method = CASE WHEN $1::varchar = 'PAID' THEN COALESCE($2, payment_method) ELSE payment_method END,
           notes = COALESCE($3, notes),
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $4 AND id::text = $5 AND is_deleted = FALSE
       RETURNING *`,
      [input.status, input.paymentMethod || null, input.notes || null, orgId, id]
    );

    if (res.rows.length === 0) return null;
    const invoice = res.rows[0] as BooksInvoice;
    if (isPaid) {
      WebhooksService.dispatchWebhookEvent(orgId, 'invoice.paid', invoice).catch(() => {});
      if (invoice.source_module === 'CRM_DEAL' && invoice.source_ref_id) {
        await db.query(
          `UPDATE crm_deals SET pipeline_stage = 'WON', updated_at = CURRENT_TIMESTAMP
           WHERE org_id = $1 AND id::text = $2`,
          [orgId, invoice.source_ref_id]
        ).catch(() => {});
      }
    }
    return invoice;
  }

  public static async softDeleteInvoice(
    orgId: string,
    id: string
  ): Promise<boolean> {
    const res = await db.query(
      `UPDATE books_invoices
       SET is_deleted = TRUE, deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND id::text = $2 AND is_deleted = FALSE
       RETURNING id`,
      [orgId, id]
    );
    return res.rows.length > 0;
  }
}

