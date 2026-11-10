/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Payables Controller (vendors, purchase bills, expenses, e-invoice)
 */

import { Context } from 'hono';
import {
  createVendor,
  deactivateVendor,
  listVendorPayments,
  listVendors,
  recordVendorPayment,
} from './books.vendors.service';
import {
  createPurchaseBill,
  getItcSummary,
  listPurchaseBills,
  softDeletePurchaseBill,
} from './books.purchases.service';
import {
  createExpense,
  getExpenseBreakdown,
  listExpenses,
} from './books.expenses.service';
import {
  generateEInvoice,
  listEInvoiceLogs,
  recordManualIrn,
} from './books.einvoice.service';

function orgIdOf(c: Context): string {
  return (c.get('orgId') as string) || (c.get('user') as any)?.orgId;
}

const KNOWN_CODES = [
  'VENDOR_INVALID',
  'PURCHASE_INVALID',
  'EXPENSE_INVALID',
  'VENDOR_PAYMENT_INVALID',
  'EINVOICE_INVALID',
  'EINVOICE_NOT_CONFIGURED',
  'LEDGER_UNBALANCED',
  'LEDGER_INVALID_LINE',
  'LEDGER_ACCOUNT_MISSING',
  'BOOKS_SERIES_UNAVAILABLE',
];

function fail(c: Context, err: any) {
  const message = String(err?.message || 'Unexpected error');
  const code = message.split(':')[0] || 'BOOKS_ERROR';
  const status = KNOWN_CODES.includes(code) ? 400 : 500;
  return c.json({ success: false, error: { code, message } }, status as any);
}

function period(c: Context): { from: string; to: string } {
  const now = new Date();
  const from = c.req.query('from') || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const to = c.req.query('to') || now.toISOString().slice(0, 10);
  return { from, to };
}

export class BooksPayablesController {
  // --------------------------------------------------------------- vendors
  public static async listVendors(c: Context) {
    try {
      const vendors = await listVendors(orgIdOf(c), c.req.query('q'));
      return c.json({ success: true, data: { total: vendors.length, vendors } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async createVendor(c: Context) {
    try {
      const body = await c.req.json();
      const vendor = await createVendor(orgIdOf(c), {
        name: body.name,
        gstin: body.gstin,
        phone: body.phone,
        email: body.email,
        addressLine: body.addressLine,
        stateCode: body.stateCode,
      });
      return c.json({ success: true, data: vendor }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async deactivateVendor(c: Context) {
    try {
      const removed = await deactivateVendor(orgIdOf(c), c.req.param('id') ?? '');
      if (!removed) {
        return c.json(
          { success: false, error: { code: 'VENDOR_NOT_FOUND', message: 'Vendor not found.' } },
          404
        );
      }
      return c.json({ success: true, data: { deactivated: true } });
    } catch (err) {
      return fail(c, err);
    }
  }

  // -------------------------------------------------------- purchase bills
  public static async listPurchaseBills(c: Context) {
    try {
      const bills = await listPurchaseBills(orgIdOf(c), {
        status: c.req.query('status'),
        from: c.req.query('from'),
        to: c.req.query('to'),
      });
      return c.json({ success: true, data: { total: bills.length, purchaseBills: bills } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async createPurchaseBill(c: Context) {
    try {
      const body = await c.req.json();
      const bill = await createPurchaseBill(orgIdOf(c), {
        vendorId: body.vendorId,
        vendorName: body.vendorName,
        vendorGstin: body.vendorGstin,
        billNumber: body.billNumber,
        billDate: body.billDate,
        dueDate: body.dueDate,
        placeOfSupply: body.placeOfSupply,
        isReverseCharge: body.isReverseCharge,
        itcEligible: body.itcEligible,
        items: body.items,
        notes: body.notes,
      });
      return c.json({ success: true, data: bill }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async deletePurchaseBill(c: Context) {
    try {
      const removed = await softDeletePurchaseBill(orgIdOf(c), c.req.param('id') ?? '');
      if (!removed) {
        return c.json(
          {
            success: false,
            error: { code: 'PURCHASE_NOT_DELETABLE', message: 'Only an unpaid bill can be deleted.' },
          },
          400
        );
      }
      return c.json({ success: true, data: { deleted: true } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async payPurchaseBill(c: Context) {
    try {
      const body = await c.req.json();
      const result = await recordVendorPayment(orgIdOf(c), {
        purchaseBillId: c.req.param('id') ?? body.purchaseBillId,
        amount: body.amount,
        paymentMethod: body.paymentMethod,
        transactionReference: body.transactionReference,
        paidAt: body.paidAt,
        notes: body.notes,
      });
      return c.json({ success: true, data: result }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async listVendorPayments(c: Context) {
    try {
      const payments = await listVendorPayments(orgIdOf(c), Number(c.req.query('limit') || 100));
      return c.json({ success: true, data: { total: payments.length, payments } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async itcSummary(c: Context) {
    try {
      const { from, to } = period(c);
      const data = await getItcSummary(orgIdOf(c), from, to);
      return c.json({ success: true, data });
    } catch (err) {
      return fail(c, err);
    }
  }

  // -------------------------------------------------------------- expenses
  public static async listExpenses(c: Context) {
    try {
      const expenses = await listExpenses(orgIdOf(c), {
        from: c.req.query('from'),
        to: c.req.query('to'),
        category: c.req.query('category'),
      });
      return c.json({ success: true, data: { total: expenses.length, expenses } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async createExpense(c: Context) {
    try {
      const body = await c.req.json();
      const expense = await createExpense(orgIdOf(c), {
        expenseDate: body.expenseDate,
        category: body.category,
        accountCode: body.accountCode,
        vendorName: body.vendorName,
        amount: body.amount,
        gstAmount: body.gstAmount,
        isItcClaimable: body.isItcClaimable,
        paymentMode: body.paymentMode,
        receiptUrl: body.receiptUrl,
      });
      return c.json({ success: true, data: expense }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async expenseBreakdown(c: Context) {
    try {
      const { from, to } = period(c);
      const data = await getExpenseBreakdown(orgIdOf(c), from, to);
      return c.json({ success: true, data: { period: { from, to }, categories: data } });
    } catch (err) {
      return fail(c, err);
    }
  }

  // ------------------------------------------------------------- e-invoice
  public static async generateEInvoice(c: Context) {
    try {
      const body = await c.req.json().catch(() => ({}));
      const invoiceId = c.req.param('id') || body.invoiceId;
      const result = await generateEInvoice(orgIdOf(c), String(invoiceId));
      const status = result.status === 'FAILED' ? 502 : 201;
      return c.json({ success: result.status !== 'FAILED', data: result }, status as any);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async listEInvoiceLogs(c: Context) {
    try {
      const logs = await listEInvoiceLogs(orgIdOf(c), Number(c.req.query('limit') || 50));
      return c.json({ success: true, data: { total: logs.length, logs } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async recordManualIrn(c: Context) {
    try {
      const body = await c.req.json();
      const ok = await recordManualIrn(orgIdOf(c), String(body.invoiceId), String(body.irn), body.ackNo);
      if (!ok) {
        return c.json(
          { success: false, error: { code: 'INVOICE_NOT_FOUND', message: 'Invoice not found.' } },
          404
        );
      }
      return c.json({ success: true, data: { recorded: true } });
    } catch (err) {
      return fail(c, err);
    }
  }
}
