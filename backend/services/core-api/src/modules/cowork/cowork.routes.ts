/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace routes — mounted at /api/v1/cowork.
 * Single login: every route requires the core-api JWT (authMiddleware);
 * there is no cowork-local user store.
 */

import { Hono } from 'hono';
import { CoworkController } from './cowork.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

export const coworkRouter = new Hono();

coworkRouter.use('*', authMiddleware);

coworkRouter.get('/status', CoworkController.getStatus);

/* Agents */
coworkRouter.get('/agents', CoworkController.listAgents);
coworkRouter.post('/agents', CoworkController.createAgent);
coworkRouter.put('/agents/:id', CoworkController.updateAgent);
coworkRouter.delete('/agents/:id', CoworkController.deleteAgent);

/* Skills */
coworkRouter.get('/skills', CoworkController.listSkills);
coworkRouter.post('/skills', CoworkController.createSkill);
coworkRouter.put('/skills/:id', CoworkController.updateSkill);
coworkRouter.delete('/skills/:id', CoworkController.deleteSkill);
coworkRouter.post('/skills/:id/toggle', CoworkController.setSkillEnabled);

/* Scheduled tasks */
coworkRouter.get('/schedules', CoworkController.listSchedules);
coworkRouter.post('/schedules', CoworkController.createSchedule);
coworkRouter.put('/schedules/:id', CoworkController.updateSchedule);
coworkRouter.delete('/schedules/:id', CoworkController.deleteSchedule);
coworkRouter.post('/schedules/:id/run-now', CoworkController.runScheduleNow);

/* Knowledge bases */
coworkRouter.get('/knowledge-bases', CoworkController.listKnowledgeBases);
coworkRouter.post('/knowledge-bases', CoworkController.createKnowledgeBase);
coworkRouter.delete('/knowledge-bases/:id', CoworkController.deleteKnowledgeBase);
coworkRouter.post('/knowledge-bases/:id/documents', CoworkController.addKbDocument);
coworkRouter.delete('/knowledge-bases/:kbId/documents/:docId', CoworkController.deleteKbDocument);

/* Conversations */
coworkRouter.post('/conversations', CoworkController.createConversation);
coworkRouter.get('/conversations', CoworkController.listConversations);
coworkRouter.get('/conversations/:id', CoworkController.getConversation);
coworkRouter.delete('/conversations/:id', CoworkController.deleteConversation);
coworkRouter.post('/conversations/:id/messages', CoworkController.sendMessage);
coworkRouter.post('/conversations/:id/messages/stream', CoworkController.sendMessageStream);

/* Connectors (authenticated) */
coworkRouter.get('/connectors', CoworkController.listConnectors);
coworkRouter.get('/connectors/zoho-books/start', CoworkController.startZohoBooks);
coworkRouter.delete('/connectors/zoho-books', CoworkController.disconnectZohoBooks);
coworkRouter.get('/connectors/zoho-books/invoices', CoworkController.listZohoInvoices);

/* Internal skills export — mounted WITHOUT the JWT auth middleware;
   guarded by COWORK_INTERNAL_TOKEN inside the handler. */
export const coworkInternalRouter = new Hono();
coworkInternalRouter.get('/skills-export', CoworkController.internalExportSkills);

/* OAuth callback — mounted WITHOUT JWT auth (browser redirect from Zoho
   carries no Bearer header); the single-use state identifies the user. */
export const coworkOAuthRouter = new Hono();
coworkOAuthRouter.get('/zoho-books/callback', CoworkController.zohoCallback);
