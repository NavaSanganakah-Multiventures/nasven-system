/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff Routes — Phase 0 foundation (org-scoped, OWNER/ADMIN only)
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';
import { AiStaffController } from './ai-staff.controller';

export const aiStaffRouter = new Hono();

aiStaffRouter.use('*', authMiddleware);

const ownerAdmin = rbacMiddleware(['OWNER', 'ADMIN']);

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

// Ledger: what the AI proposed or did
aiStaffRouter.get('/actions', ownerAdmin, AiStaffController.listActions);
