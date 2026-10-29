/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Subscription & Dynamic Plans Router
 * Sub-250 Lines Modular Architecture
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';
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

// Superadmin Dynamic Plan Management
subscriptionRouter.get('/admin/plans', rbacMiddleware(['OWNER']), PlansAdminController.listAllPlans);
subscriptionRouter.post('/admin/plans', rbacMiddleware(['OWNER']), PlansAdminController.createPlan);
subscriptionRouter.get('/admin/plans/:plan_id', rbacMiddleware(['OWNER']), PlansAdminController.getPlan);
subscriptionRouter.put('/admin/plans/:plan_id', rbacMiddleware(['OWNER']), PlansAdminController.updatePlan);
subscriptionRouter.delete('/admin/plans/:plan_id', rbacMiddleware(['OWNER']), PlansAdminController.deletePlan);
subscriptionRouter.post('/admin/subscriptions/assign', rbacMiddleware(['OWNER']), PlansAdminController.assignPlanToOrg);

