/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Controller — GST Invoicing & Ledger API Controller
 */

import { Context } from 'hono';
import { BooksService } from './books.service';
import { BooksPaymentsService } from './books.payments.service';
import { BooksReportsService } from './books.reports.service';
import { BooksPdfService } from './books.pdf.service';
import { BooksCustomersService } from './books.customers.service';
import { publicErrorMessage } from '../../core/http/error-response';
import type {
  CreateInvoiceInput,
  UpdateInvoiceStatusInput,
  InvoiceStatus,
  RecordPaymentInput,
} from './books.types';

export class BooksController {
  public static async listInvoices(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const status = c.req.query('status') as InvoiceStatus | undefined;
    const sourceModule = c.req.query('source_module') || c.req.query('sourceModule');
    const q = c.req.query('q');
    const limit = c.req.query('limit') ? Number(c.req.query('limit')) : undefined;
    const offset = c.req.query('offset') ? Number(c.req.query('offset')) : undefined;

    try {
      const data = await BooksService.listInvoices(orgId, { status, sourceModule, q, limit, offset });
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const invoice = await BooksService.getInvoice(orgId, id);
      if (!invoice) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } }, 404);
      }
      return c.json({ success: true, data: invoice });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getInvoicePdf(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';
    const autoPrint = c.req.query('print') === 'true';

    try {
      const invoice = await BooksService.getInvoice(orgId, id);
      if (!invoice) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } }, 404);
      }
      const html = BooksPdfService.renderInvoiceHtml(invoice, autoPrint);
      return c.html(html);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'RENDER_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = (await c.req.json()) as CreateInvoiceInput;

    if (!body?.customerName?.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'customerName is required' } }, 400);
    }

    try {
      const invoice = await BooksService.createInvoice(orgId, body);
      return c.json({ success: true, data: invoice }, 201);
    } catch (err: any) {
      if (err.code === '23505') {
        return c.json({ success: false, error: { code: 'DUPLICATE_INVOICE_NUMBER', message: 'Invoice number already exists for this organization.' } }, 409);
      }
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateStatus(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';
    const body = (await c.req.json()) as UpdateInvoiceStatusInput;

    const validStatuses: InvoiceStatus[] = ['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'];
    if (!body?.status || !validStatuses.includes(body.status)) {
      return c.json({ success: false, error: { code: 'INVALID_STATUS', message: 'Valid status must be DRAFT, ISSUED, PARTIALLY_PAID, PAID, or CANCELLED' } }, 400);
    }

    try {
      const updated = await BooksService.updateInvoiceStatus(orgId, id, body);
      if (!updated) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found or already deleted' } }, 404);
      }
      return c.json({ success: true, message: `Invoice status updated to ${body.status}`, data: updated });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async recordPayment(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';
    const body = (await c.req.json()) as RecordPaymentInput;

    if (!body?.amount || Number(body.amount) <= 0 || !body?.paymentMethod?.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'amount (>0) and paymentMethod are required' } }, 400);
    }

    try {
      const result = await BooksPaymentsService.recordPayment(orgId, id, body);
      return c.json({ success: true, message: 'Payment recorded and invoice balance updated successfully', data: result }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'PAYMENT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listPayments(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const invoiceId = c.req.query('invoiceId');

    try {
      const data = await BooksPaymentsService.listPayments(orgId, invoiceId);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getCustomerLedger(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;

    try {
      const data = await BooksReportsService.getCustomerLedger(orgId);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listCustomers(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const q = c.req.query('q');

    try {
      const data = await BooksCustomersService.listUnifiedCustomers(orgId, q);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createCustomer(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }
    try {
      // Parsed inside the try: a malformed body is a 400, not a 500.
      const body = await c.req.json().catch(() => ({}));
      const data = await BooksCustomersService.createOrUpsertCustomer(orgId, body);
      return c.json({ success: true, data }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'CREATE_CUSTOMER_FAILED', message: 'Customer could not be saved' } },
        400
      );
    }
  }

  public static async getGstReport(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const period = c.req.query('period');

    try {
      const data = await BooksReportsService.getGstReport(orgId, period);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async softDeleteInvoice(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const deleted = await BooksService.softDeleteInvoice(orgId, id);
      if (!deleted) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found or already deleted' } }, 404);
      }
      return c.json({ success: true, message: 'Invoice soft-deleted safely. Ledger historical integrity preserved.' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
