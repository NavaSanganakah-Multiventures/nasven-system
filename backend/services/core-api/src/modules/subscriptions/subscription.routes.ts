/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Subscription & Dynamic Plans Router
 * Sub-250 Lines Modular Architecture
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware, superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { PlansAdminController } from './plans-admin.controller';
import { SubscriptionController } from './subscription.controller';

export const subscriptionRouter = new Hono();

// Public Plans Discovery
subscriptionRouter.get('/plans', SubscriptionController.listPublicPlans);

// Protected Routes
subscriptionRouter.use('*', authMiddleware);

// Tenant Self-Service
subscriptionRouter.get('/my-entitlements', SubscriptionController.getMyEntitlements);
subscriptionRouter.post('/subscribe', rbacMiddleware(['OWNER', 'ADMIN']), SubscriptionController.subscribe);

// Superadmin Dynamic Plan Management (Strictly Superadmin only)
subscriptionRouter.get('/admin/plans', superAdminOnlyMiddleware(), PlansAdminController.listAllPlans);
subscriptionRouter.post('/admin/plans', superAdminOnlyMiddleware(), PlansAdminController.createPlan);
subscriptionRouter.get('/admin/plans/:plan_id', superAdminOnlyMiddleware(), PlansAdminController.getPlan);
subscriptionRouter.put('/admin/plans/:plan_id', superAdminOnlyMiddleware(), PlansAdminController.updatePlan);
subscriptionRouter.delete('/admin/plans/:plan_id', superAdminOnlyMiddleware(), PlansAdminController.deletePlan);
subscriptionRouter.post('/admin/subscriptions/assign', superAdminOnlyMiddleware(), PlansAdminController.assignPlanToOrg);
