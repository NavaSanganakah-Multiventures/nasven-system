/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Routes
 */

import { Hono } from 'hono';
import { CrmController } from './crm.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const crmRouter = new Hono();

crmRouter.use('*', authMiddleware);

crmRouter.get('/contacts', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.listContacts);
crmRouter.get('/contacts/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.getContact);
crmRouter.post('/contacts', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.createContact);
crmRouter.put('/contacts/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.updateContact);
crmRouter.delete('/contacts/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), CrmController.deleteContact);
