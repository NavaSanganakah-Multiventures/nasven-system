/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Marketing Campaigns & Lead Ingestion Routes
 */

import { Hono } from 'hono';
import { MarketingController } from './marketing.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const marketingRouter = new Hono();

// Public embeddable form submission endpoint
marketingRouter.post('/forms/:id/submit', MarketingController.submitForm);

// Protected form builder & submissions
marketingRouter.use('/forms/*', authMiddleware);
marketingRouter.use('/forms', authMiddleware);
marketingRouter.use('/consent', authMiddleware);

marketingRouter.get('/forms', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), MarketingController.listForms);
marketingRouter.post('/forms', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), MarketingController.createForm);
marketingRouter.get('/forms/:id/submissions', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), MarketingController.listSubmissions);
marketingRouter.post('/consent', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), MarketingController.recordConsent);
