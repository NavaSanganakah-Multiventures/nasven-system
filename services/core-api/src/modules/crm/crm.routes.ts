/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Router
 */

import { Hono } from 'hono';
import { CrmController } from './crm.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requirePermission } from '../../middlewares/rbac.middleware';

export const crmRouter = new Hono();

crmRouter.use('*', authMiddleware);

crmRouter.get('/contacts', requirePermission('crm:read'), CrmController.listContacts);
crmRouter.post('/contacts', requirePermission('crm:write'), CrmController.createContact);
crmRouter.patch('/contacts/:id', requirePermission('crm:write'), CrmController.updateContact);
