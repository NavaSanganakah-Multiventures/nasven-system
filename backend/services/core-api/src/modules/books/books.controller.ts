/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Controller - Financial & GST Invoicing Engine
 * Live PostgreSQL 17 Direct Queries & Soft Delete Ledger Protection
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';

export class BooksController {
  public static async listInvoices(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    try {
      const res = await db.query(
        `SELECT * FROM books_invoices
         WHERE org_id = $1 AND is_deleted = FALSE
         ORDER BY created_at DESC`,
        [orgId]
      );
      return c.json({ success: true, data: { total: res.rows.length, invoices: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async getInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        'SELECT * FROM books_invoices WHERE org_id = $1 AND id = $2',
        [orgId, id]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async createInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.customerName) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'customerName is required' } },
        400
      );
    }

    const items = body.items || [];
    const totalAmount = items.reduce(
      (sum: number, it: any) => sum + (Number(it.qty || 1) * Number(it.unitPrice || 0)),
      0
    );
    const taxAmount = Number((totalAmount * 0.18).toFixed(2));
    const invoiceNumber = body.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`;

    try {
      const res = await db.query(
        `INSERT INTO books_invoices
         (org_id, invoice_number, customer_name, total_amount, tax_amount, status, line_items)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          orgId,
          invoiceNumber,
          body.customerName,
          totalAmount,
          taxAmount,
          body.status || 'ISSUED',
          JSON.stringify(items),
        ]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: err.message } }, 500);
    }
  }

  public static async softDeleteInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        `UPDATE books_invoices
         SET is_deleted = TRUE, deleted_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING id`,
        [orgId, id]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } }, 404);
      }

      return c.json({
        success: true,
        message: 'Invoice soft-deleted safely. Ledger historical integrity preserved.',
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: err.message } }, 500);
    }
  }
}
