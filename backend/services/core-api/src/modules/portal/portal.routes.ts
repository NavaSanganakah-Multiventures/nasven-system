/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal Router (Rule 16 §1)
 *
 * Platform-level surface: only an authenticated Superadmin may act for a
 * client organization. Mounted at /api/v1/portal.
 */

import { Hono } from 'hono';
import { PortalConnectionsController } from './portal.connections.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';

export const portalRouter = new Hono();

portalRouter.use('*', authMiddleware, superAdminOnlyMiddleware());

// Connection vault
portalRouter.get('/connections', PortalConnectionsController.list);
portalRouter.post('/connections', PortalConnectionsController.connect);
portalRouter.get('/connections/:provider', PortalConnectionsController.status);
portalRouter.post('/connections/:provider/verify', PortalConnectionsController.verify);
portalRouter.delete('/connections/:provider', PortalConnectionsController.revoke);
