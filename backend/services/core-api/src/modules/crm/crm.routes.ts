/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Routes
 * Rule 12 — Sub-250 Lines Modular Implementation | Rule 13 — Zero-Impact Extensibility
 */

import { Hono } from 'hono';
import { CrmController } from './crm.controller';
import { CrmActivitiesController } from './crm.activities.controller';
import { CrmDealsController } from './crm.deals.controller';
import { CrmDealsPipelineController } from './crm.deals.pipeline.controller';
import { CrmDealsConversionController } from './crm.deals.conversion.controller';
import { CrmProfile360Controller } from './crm.profile-360.controller';
import { CrmCommsController } from './crm.comms.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const crmRouter = new Hono();

crmRouter.use('*', authMiddleware);

// Contacts & Leads
crmRouter.get('/contacts', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.listContacts);
crmRouter.get('/contacts/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.getContact);
crmRouter.post('/contacts', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.createContact);
crmRouter.post('/contacts/bulk', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), CrmController.bulkImportContacts);
crmRouter.put('/contacts/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmController.updateContact);
crmRouter.delete('/contacts/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), CrmController.deleteContact);
crmRouter.get('/contacts/:id/profile-360', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmProfile360Controller.getProfile360);

// Interaction Timeline & Activities
crmRouter.get('/contacts/:id/activities', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmActivitiesController.listActivities);
crmRouter.post('/contacts/:id/activities', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmActivitiesController.createActivity);

// Communications Quick Actions (Click-to-Call, Bridge, WhatsApp)
crmRouter.post('/contacts/:id/call', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmCommsController.callContact);
crmRouter.post('/contacts/:id/bridge-call', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmCommsController.bridgeCallContact);
crmRouter.post('/contacts/:id/whatsapp', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmCommsController.sendWhatsApp);

// Deals & Sales Pipeline
crmRouter.get('/deals/summary', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmDealsPipelineController.getDealSummary);
crmRouter.get('/deals', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmDealsController.listDeals);
crmRouter.get('/deals/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmDealsController.getDeal);
crmRouter.post('/deals', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmDealsController.createDeal);
crmRouter.put('/deals/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmDealsController.updateDeal);
crmRouter.patch('/deals/:id/stage', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CrmDealsPipelineController.updateDealStage);
crmRouter.post('/deals/:id/convert-to-invoice', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), CrmDealsConversionController.convertToInvoice);
crmRouter.delete('/deals/:id', rbacMiddleware(['OWNER', 'ADMIN']), CrmDealsController.deleteDeal);
