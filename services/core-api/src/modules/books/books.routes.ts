/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Routes
 */

import { Hono } from 'hono';
import { BooksController } from './books.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const booksRouter = new Hono();

booksRouter.use('*', authMiddleware);

booksRouter.get('/invoices', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.listInvoices);
booksRouter.get('/invoices/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), BooksController.getInvoice);
booksRouter.post('/invoices', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), BooksController.createInvoice);
booksRouter.delete('/invoices/:id', rbacMiddleware(['OWNER', 'ADMIN']), BooksController.softDeleteInvoice);
