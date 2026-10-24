/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Router (Financials & Accounting)
 */

import { Hono } from 'hono';
import { BooksController } from './books.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requirePermission } from '../../middlewares/rbac.middleware';

export const booksRouter = new Hono();

booksRouter.use('*', authMiddleware);

booksRouter.get('/invoices', requirePermission('books:read'), BooksController.listInvoices);
booksRouter.post('/invoices', requirePermission('books:write'), BooksController.createInvoice);
booksRouter.delete('/invoices/:id', requirePermission('books:admin'), BooksController.softDeleteInvoice);
