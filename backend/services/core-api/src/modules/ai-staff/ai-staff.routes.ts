/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff Routes — Phase 0 foundation (org-scoped, OWNER/ADMIN only)
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';
import { AiStaffController } from './ai-staff.controller';
import { AiStaffApprovalsController } from './ai-staff.approvals.controller';
import { AiCopilotController } from './ai-copilot.controller';

export const aiStaffRouter = new Hono();

aiStaffRouter.use('*', authMiddleware);

const ownerAdmin = rbacMiddleware(['OWNER', 'ADMIN']);

// Conversational AI Copilot (Interactive Assistant & Background Automation)
aiStaffRouter.post('/chat', ownerAdmin, AiCopilotController.chat);
aiStaffRouter.get('/conversations', ownerAdmin, AiCopilotController.listConversations);
aiStaffRouter.get('/conversations/:id', ownerAdmin, AiCopilotController.getConversation);
aiStaffRouter.delete('/conversations/:id', ownerAdmin, AiCopilotController.deleteConversation);

// Autonomy ceiling, quiet hours, caps and the kill switch
aiStaffRouter.get('/settings', ownerAdmin, AiStaffController.getSettings);
aiStaffRouter.put('/settings', ownerAdmin, AiStaffController.updateSettings);
aiStaffRouter.post('/kill-switch', ownerAdmin, AiStaffController.killSwitch);

// Vocabulary a policy may use (tools, events, threshold fields)
aiStaffRouter.get('/catalog', ownerAdmin, AiStaffController.catalog);

// Natural-language policy compiler + dry-run preview
aiStaffRouter.post('/policies/preview', ownerAdmin, AiStaffController.previewPolicy);
aiStaffRouter.post('/policies', ownerAdmin, AiStaffController.createPolicy);
aiStaffRouter.get('/policies', ownerAdmin, AiStaffController.listPolicies);
aiStaffRouter.get('/policies/:id', ownerAdmin, AiStaffController.getPolicy);
aiStaffRouter.post('/policies/:id/status', ownerAdmin, AiStaffController.setStatus);
aiStaffRouter.post('/policies/:id/dry-run', ownerAdmin, AiStaffController.dryRun);

// Approval inbox — every write action that needs a human (Rule 14 §5)
aiStaffRouter.get('/approvals', ownerAdmin, AiStaffApprovalsController.list);
aiStaffRouter.post('/approvals/expire', ownerAdmin, AiStaffApprovalsController.expire);
aiStaffRouter.post('/approvals/:id/decide', ownerAdmin, AiStaffApprovalsController.decide);

// Manual execution of a single policy (dashboard "run now")
aiStaffRouter.post('/policies/:id/run', ownerAdmin, AiStaffApprovalsController.runPolicy);

// Ledger: what the AI proposed or did
aiStaffRouter.get('/actions', ownerAdmin, AiStaffController.listActions);
