/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books (Financials & GST Accounting) Controller
 * Enforces Soft Delete (is_deleted, deleted_at) & Audit Safety.
 */

import { Context } from 'hono';

const booksInvoicesStore = new Map<string, any[]>();

export class BooksController {
  public static async listInvoices(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const all = booksInvoicesStore.get(orgId) || [];
    // Filter out soft-deleted records
    const active = all.filter((inv) => !inv.isDeleted);

    return c.json({
      success: true,
      data: { invoices: active, total: active.length },
    });
  }

  public static async createInvoice(c: Context) {
    try {
      const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
      const body = await c.req.json();

      if (!body.customerName || !body.items || !Array.isArray(body.items)) {
        return c.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_FAILED',
              message: 'customerName and items array are required',
            },
          },
          400
        );
      }

      const totalAmount = body.items.reduce(
        (sum: number, it: any) => sum + (it.qty || 1) * (it.unitPrice || 0),
        0
      );
      const taxAmount = Number((totalAmount * 0.18).toFixed(2)); // 18% standard GST

      const newInvoice = {
        id: `inv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        orgId,
        invoiceNumber: body.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`,
        customerName: body.customerName,
        lineItems: body.items,
        totalAmount,
        taxAmount,
        grandTotal: totalAmount + taxAmount,
        status: body.status || 'ISSUED',
        isDeleted: false,
        deletedAt: null,
        createdAt: new Date().toISOString(),
      };

      const existing = booksInvoicesStore.get(orgId) || [];
      existing.unshift(newInvoice);
      booksInvoicesStore.set(orgId, existing);

      return c.json({ success: true, data: newInvoice }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'CREATE_FAILED', message: err.message } },
        400
      );
    }
  }

  public static async softDeleteInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const id = c.req.param('id') || '';

    const invoices = booksInvoicesStore.get(orgId) || [];
    const index = invoices.findIndex((inv) => inv.id === id);

    if (index === -1) {
      return c.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } },
        404
      );
    }

    invoices[index] = {
      ...invoices[index],
      isDeleted: true,
      deletedAt: new Date().toISOString(),
    };

    return c.json({
      success: true,
      message: 'Invoice soft-deleted safely. Ledger historical integrity preserved.',
    });
  }
}
