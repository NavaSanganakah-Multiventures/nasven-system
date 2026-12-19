/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace routes — mounted at /api/v1/cowork.
 * Single login: every route requires the core-api JWT (authMiddleware);
 * there is no cowork-local user store. The Zoho OAuth callback lives on a
 * separate router without JWT auth (browser redirect carries no Bearer;
 * the single-use state + browser cookie identify the user).
 */

import { Hono } from 'hono';
import { CoworkController } from './cowork.controller';
import { CoworkWorkController } from './cowork-work.controller';
import { CoworkConversationsController } from './cowork-conversations.controller';
import { CoworkConnectorsController } from './cowork-connectors.controller';
import { CoworkZohoPdfController } from './cowork-zoho-pdf.controller';
import { CoworkUsageController } from './cowork-usage.controller';
import { CoworkAiProvidersController } from './cowork-ai-providers.controller';
import { CoworkIntegrationsController } from './cowork-integrations.controller';
import { CoworkMcpOAuthController } from './cowork-mcp-oauth.controller';
import { CoworkInternalController } from './cowork-internal.controller';
import { CoworkMoreConnectorsController } from './cowork-more-connectors.controller';
import { CoworkApprovalsController } from './cowork-approvals.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

export const coworkRouter = new Hono();

coworkRouter.use('*', authMiddleware);

coworkRouter.get('/status', CoworkController.getStatus);
coworkRouter.get('/me', CoworkController.getMe);
coworkRouter.get('/usage/me', CoworkUsageController.getMyUsage);
coworkRouter.get('/usage/admin/overview', CoworkUsageController.getAdminOverview);

/* Connector write approvals (user Allow/Deny gate — never silent edits) */
coworkRouter.post('/approvals', CoworkApprovalsController.createApproval);
coworkRouter.get('/approvals', CoworkApprovalsController.listApprovals);
coworkRouter.post('/approvals/:id/decide', CoworkApprovalsController.decideApproval);
coworkRouter.post('/approvals/:id/execute', CoworkApprovalsController.executeApproval);

/* AI providers (per-user encrypted keys) */
coworkRouter.get('/ai-providers', CoworkAiProvidersController.listProviders);
coworkRouter.post('/ai-providers', CoworkAiProvidersController.saveProvider);
coworkRouter.post('/ai-providers/test', CoworkAiProvidersController.testProvider);
coworkRouter.delete('/ai-providers/:provider', CoworkAiProvidersController.deleteProvider);

/* Integrations: MCP servers + custom APIs + document attach (migration 0097) */
coworkRouter.get('/integrations', CoworkIntegrationsController.list);
coworkRouter.post('/integrations/mcp', CoworkIntegrationsController.saveMcp);
coworkRouter.delete('/integrations/mcp/:id', CoworkIntegrationsController.deleteMcp);
coworkRouter.post('/integrations/mcp/:id/test', CoworkIntegrationsController.testMcp);
coworkRouter.post('/integrations/mcp/:id/oauth/start', CoworkMcpOAuthController.startMcpOAuth);
coworkRouter.post('/integrations/mcp/:id/oauth/disconnect', CoworkMcpOAuthController.disconnectMcpOAuth);
coworkRouter.post('/integrations/apis', CoworkIntegrationsController.saveApi);
coworkRouter.delete('/integrations/apis/:id', CoworkIntegrationsController.deleteApi);
coworkRouter.post('/integrations/apis/:id/test', CoworkIntegrationsController.testApi);
coworkRouter.post(
  '/knowledge-bases/:id/documents/attach',
  CoworkIntegrationsController.attachDocument
);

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

/* Scheduled tasks + knowledge bases */
coworkRouter.get('/schedules', CoworkWorkController.listSchedules);
coworkRouter.post('/schedules', CoworkWorkController.createSchedule);
coworkRouter.put('/schedules/:id', CoworkWorkController.updateSchedule);
coworkRouter.delete('/schedules/:id', CoworkWorkController.deleteSchedule);
coworkRouter.post('/schedules/:id/run-now', CoworkWorkController.runScheduleNow);
coworkRouter.get('/knowledge-bases', CoworkWorkController.listKnowledgeBases);
coworkRouter.post('/knowledge-bases', CoworkWorkController.createKnowledgeBase);
coworkRouter.delete('/knowledge-bases/:id', CoworkWorkController.deleteKnowledgeBase);
coworkRouter.post('/knowledge-bases/:id/documents', CoworkWorkController.addKbDocument);
coworkRouter.delete('/knowledge-bases/:kbId/documents/:docId', CoworkWorkController.deleteKbDocument);

/* Conversations */
coworkRouter.post('/conversations', CoworkConversationsController.createConversation);
coworkRouter.get('/conversations', CoworkConversationsController.listConversations);
coworkRouter.get('/conversations/:id', CoworkConversationsController.getConversation);
coworkRouter.delete('/conversations/:id', CoworkConversationsController.deleteConversation);
coworkRouter.post('/conversations/:id/messages', CoworkConversationsController.sendMessage);
coworkRouter.post('/conversations/:id/messages/stream', CoworkConversationsController.sendMessageStream);

/* Connectors (authenticated) */
coworkRouter.get('/connectors', CoworkConnectorsController.listConnectors);
coworkRouter.get('/connectors/zoho-books/start', CoworkConnectorsController.startZohoBooks);
coworkRouter.delete('/connectors/zoho-books', CoworkConnectorsController.disconnectZohoBooks);
coworkRouter.get('/connectors/zoho-books/invoices', CoworkConnectorsController.listZohoInvoices);
coworkRouter.get('/connectors/zoho-books/invoices/:id/pdf', CoworkZohoPdfController.downloadZohoInvoicePdf);
coworkRouter.get('/connectors/zoho-books/bills/:id/pdf', CoworkZohoPdfController.downloadZohoBillPdf);
coworkRouter.get('/connectors/zoho-books/organizations', CoworkConnectorsController.listZohoOrganizations);
coworkRouter.get('/connectors/github/workflows', CoworkConnectorsController.listGithubWorkflows);
coworkRouter.get('/connectors/github/runs', CoworkConnectorsController.listGithubWorkflowRuns);
coworkRouter.patch('/connectors/zoho-books/org', CoworkConnectorsController.saveZohoOrg);

/* Additional OAuth connectors (Gmail, Google Drive, Slack, GitHub, Notion) */
coworkRouter.get('/connectors/:provider/start', CoworkMoreConnectorsController.start);
coworkRouter.delete('/connectors/:provider', CoworkMoreConnectorsController.disconnect);
coworkRouter.get('/connectors/:provider/documents', CoworkMoreConnectorsController.documents);

/* Additional OAuth connectors (Gmail, Google Drive, Slack, GitHub, Notion) */
coworkRouter.get('/connectors/:provider/start', CoworkMoreConnectorsController.start);
coworkRouter.delete('/connectors/:provider', CoworkMoreConnectorsController.disconnect);
coworkRouter.get('/connectors/:provider/documents', CoworkMoreConnectorsController.documents);

/* OAuth callback — mounted WITHOUT JWT auth (see file header). */
export const coworkOAuthRouter = new Hono();
coworkOAuthRouter.get('/mcp/:id/callback', CoworkMcpOAuthController.callbackMcpOAuth);
coworkOAuthRouter.get('/zoho-books/callback', CoworkConnectorsController.zohoCallback);
coworkOAuthRouter.get('/:provider/callback', CoworkMoreConnectorsController.callback);

/* Internal MCP proxy for the LangGraph service — shared-secret auth only,
   mounted WITHOUT JWT authMiddleware like the OAuth callback router. */
export const coworkInternalRouter = new Hono();
coworkInternalRouter.post('/mcp/tools/list', CoworkInternalController.listMcpTools);
coworkInternalRouter.post('/mcp/tools/call', CoworkInternalController.callMcpTool);
