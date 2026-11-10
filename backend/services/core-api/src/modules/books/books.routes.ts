/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Routes — Multi-Tenant GST Invoicing & Ledger API
 */

import { Hono } from 'hono';
import { BooksController } from './books.controller';
import { BooksTelephonyController } from './books.telephony.controller';
import { BooksMastersController } from './books.masters.controller';
import { BooksFinancialController } from './books.financial.controller';
import { BooksPayablesController } from './books.payables.controller';
import { BooksCredentialsController } from './books.credentials.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const booksRouter = new Hono();

booksRouter.use('*', authMiddleware);

booksRouter.get('/invoices', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.listInvoices);
booksRouter.get('/invoices/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.getInvoice);
booksRouter.get('/invoices/:id/pdf', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.getInvoicePdf);
booksRouter.post('/invoices', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksController.createInvoice);
booksRouter.patch('/invoices/:id/status', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksController.updateStatus);
booksRouter.post('/invoices/:id/payments', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksController.recordPayment);
booksRouter.delete('/invoices/:id', rbacMiddleware(['OWNER', 'ADMIN']), BooksController.softDeleteInvoice);

// Plivo Telephony & Payment Recovery (Voice Bridge only)
booksRouter.post('/invoices/:id/call-customer', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksTelephonyController.callCustomer);

// Payments & Customer Directory (Unified with CRM - Rule 09)
booksRouter.get('/payments', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.listPayments);
booksRouter.get('/customers', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.listCustomers);
booksRouter.post('/customers', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksController.createCustomer);
booksRouter.get('/reports/ledger', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.getCustomerLedger);

// GST & Turnover Reports
booksRouter.get('/reports/gst', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksController.getGstReport);

// ---------------------------------------------------------------------------
// Double-Entry Ledger Core (Migration 0041)
// Chart of accounts, item master, credit notes and financial statements.
// ---------------------------------------------------------------------------

// Chart of accounts
booksRouter.get('/accounts', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksMastersController.listAccounts);
booksRouter.post('/accounts', rbacMiddleware(['OWNER', 'ADMIN']), BooksMastersController.createAccount);
booksRouter.delete('/accounts/:code', rbacMiddleware(['OWNER', 'ADMIN']), BooksMastersController.deactivateAccount);

// Item master (HSN/SAC + GST rate per item)
booksRouter.get('/items', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksMastersController.listItems);
booksRouter.post('/items', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksMastersController.createItem);
booksRouter.delete('/items/:id', rbacMiddleware(['OWNER', 'ADMIN']), BooksMastersController.deactivateItem);

// Credit notes (must point at an original invoice)
booksRouter.get('/credit-notes', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksMastersController.listCreditNotes);
booksRouter.post('/credit-notes', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksMastersController.createCreditNote);

// Financial statements — served from the ledger, never from invoices
booksRouter.get('/reports/trial-balance', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksFinancialController.trialBalance);
booksRouter.get('/reports/profit-loss', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksFinancialController.profitAndLoss);
booksRouter.get('/reports/balance-sheet', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksFinancialController.balanceSheet);
booksRouter.get('/reports/daybook', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksFinancialController.dayBook);

// ---------------------------------------------------------------------------
// Phase 2 — Payables loop and e-invoicing
// ---------------------------------------------------------------------------

// Vendors
booksRouter.get('/vendors', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksPayablesController.listVendors);
booksRouter.post('/vendors', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.createVendor);
booksRouter.delete('/vendors/:id', rbacMiddleware(['OWNER', 'ADMIN']), BooksPayablesController.deactivateVendor);

// Purchase bills (input tax credit)
booksRouter.get('/purchase-bills', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksPayablesController.listPurchaseBills);
booksRouter.post('/purchase-bills', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.createPurchaseBill);
booksRouter.delete('/purchase-bills/:id', rbacMiddleware(['OWNER', 'ADMIN']), BooksPayablesController.deletePurchaseBill);
booksRouter.post('/purchase-bills/:id/payments', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.payPurchaseBill);
booksRouter.get('/vendor-payments', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksPayablesController.listVendorPayments);
booksRouter.get('/reports/itc-summary', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.itcSummary);

// Expenses
booksRouter.get('/expenses', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksPayablesController.listExpenses);
booksRouter.post('/expenses', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksPayablesController.createExpense);
booksRouter.get('/reports/expense-breakdown', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.expenseBreakdown);

// e-Invoice (IRN) — records MANUAL until GSP credentials exist
booksRouter.post('/invoices/:id/einvoice', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.generateEInvoice);
booksRouter.post('/einvoice/manual-irn', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.recordManualIrn);
booksRouter.get('/einvoice/logs', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksPayablesController.listEInvoiceLogs);

// ---------------------------------------------------------------------------
// GST API credentials — the taxpayer's keys, encrypted at rest
// ---------------------------------------------------------------------------
booksRouter.get('/gst-credentials', rbacMiddleware(['OWNER', 'ADMIN']), BooksCredentialsController.list);
booksRouter.post('/gst-credentials', rbacMiddleware(['OWNER', 'ADMIN']), BooksCredentialsController.save);
booksRouter.delete('/gst-credentials/:id', rbacMiddleware(['OWNER', 'ADMIN']), BooksCredentialsController.remove);
booksRouter.post('/gst-credentials/:id/test', rbacMiddleware(['OWNER', 'ADMIN']), BooksCredentialsController.test);
