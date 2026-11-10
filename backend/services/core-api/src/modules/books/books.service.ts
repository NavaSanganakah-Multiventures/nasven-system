/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Service Layer (Direct PostgreSQL Pool)
 */

import { db } from '../../core/db/pool';
import { WebhooksService } from '../integrations/webhooks.service';
import { computeInvoiceTotals, stateCodeFromGstin } from './books.gst';
import { allocateNumber } from './books.series.service';
import { withTransaction } from './books.ledger.service';
import { postInvoiceEntry } from './books.posting.rules';
import { ensureSystemAccounts } from './books.accounts.service';
import { enrichLinesFromMaster } from './books.items.service';
import { getOrgGstProfile, resolveContactId } from './books.contact-resolver';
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
    // 1. Line items come from the master where possible, so HSN and the GST
    //    rate are never retyped by hand on the invoice screen.
    const rawItems = (input.items || []).map((item) => ({
      description: String(item.description || '').trim(),
      qty: Number(item.qty ?? 1),
      unitPrice: Number(item.unitPrice ?? 0),
      hsnCode: item.hsnCode,
      gstRate: Number((item as { gstRate?: number }).gstRate ?? NaN) || undefined,
    }));
    const items = await enrichLinesFromMaster(orgId, rawItems);

    // 2. One customer, one record (Rule 09) — never a duplicate contact.
    const contactId = await resolveContactId(orgId, input);

    // 3. GST split is computed, never assumed: same state => CGST+SGST,
    //    different state => IGST.
    const profile = await getOrgGstProfile(orgId);
    const placeOfSupply =
      input.placeOfSupply?.trim() ||
      stateCodeFromGstin(input.customerGstin) ||
      profile.stateCode ||
      null;
    const totals = computeInvoiceTotals(items, {
      sellerStateCode: profile.stateCode,
      placeOfSupply,
    });

    const invoiceDate = input.invoiceDate || new Date().toISOString().slice(0, 10);
    const status = input.status || 'ISSUED';

    await ensureSystemAccounts(orgId);

    // 4. Invoice + consecutive number + journal entry commit together or not
    //    at all. A rolled-back invoice never burns a GST number.
    const invoice = await withTransaction(async (q) => {
      const allocated = input.invoiceNumber?.trim()
        ? { number: input.invoiceNumber.trim() }
        : await allocateNumber(q, orgId, {
            docType: 'INVOICE',
            date: invoiceDate,
            gstin: profile.gstin,
          });

      const res = await q(
        `INSERT INTO books_invoices (
           org_id, contact_id, invoice_number, customer_name, customer_gstin,
           customer_email, customer_phone, billing_address, due_date, invoice_date,
           place_of_supply, subtotal_amount, taxable_amount, total_amount, tax_amount,
           cgst_amount, sgst_amount, igst_amount, cess_amount, round_off, status,
           line_items, notes, terms, source_module, source_ref_id
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
           $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21,
           $22::jsonb, $23, $24, $25, $26
         )
         RETURNING *`,
        [
          orgId,
          contactId,
          allocated.number,
          input.customerName.trim(),
          input.customerGstin?.trim() || null,
          input.customerEmail?.trim() || null,
          input.customerPhone?.trim() || null,
          input.billingAddress?.trim() || null,
          input.dueDate || null,
          invoiceDate,
          placeOfSupply,
          totals.taxableAmount,
          totals.taxableAmount,
          Number((totals.taxableAmount + totals.roundOff).toFixed(2)),
          totals.taxAmount,
          totals.cgstAmount,
          totals.sgstAmount,
          totals.igstAmount,
          totals.cessAmount,
          totals.roundOff,
          status,
          JSON.stringify(totals.lines),
          input.notes || null,
          input.terms || null,
          input.sourceModule || 'MANUAL',
          input.sourceRefId || null,
        ]
      );

      const created = res.rows[0] as BooksInvoice;
      const entry = await postInvoiceEntry(q, orgId, created as any, totals);
      await q(
        `UPDATE books_invoices SET journal_entry_id = $1 WHERE id = $2 AND org_id = $3`,
        [entry.id, created.id, orgId]
      );
      return { ...created, journal_entry_id: entry.id } as BooksInvoice;
    });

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

