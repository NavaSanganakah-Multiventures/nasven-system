/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Routes — Multi-Tenant GST Invoicing & Ledger API
 */

import { Hono } from 'hono';
import { BooksController } from './books.controller';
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

// Payments & Ledger
booksRouter.get('/payments', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.listPayments);
booksRouter.get('/customers', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.getCustomerLedger);

// GST & Turnover Reports
booksRouter.get('/reports/gst', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksController.getGstReport);
