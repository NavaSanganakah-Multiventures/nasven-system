/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal Router (Rule 16 §1)
 *
 * Platform-level surface: only an authenticated Superadmin may act for a
 * client organization. Mounted at /api/v1/portal.
 */

import { Hono } from 'hono';
import { PortalConnectionsController } from './portal.connections.controller';
import { PortalProjectsController } from './portal.projects.controller';
import { PortalRunsController } from './portal.runs.controller';
import { PortalIntegrationsController } from './portal.integrations.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { portalRbacMiddleware } from './portal.auth';

export const portalRouter = new Hono();

portalRouter.use('*', authMiddleware, portalRbacMiddleware);

// Connection vault
portalRouter.get('/connections', PortalConnectionsController.list);
portalRouter.post('/connections', PortalConnectionsController.connect);
portalRouter.get('/connections/:provider', PortalConnectionsController.status);
portalRouter.post('/connections/:provider/verify', PortalConnectionsController.verify);
portalRouter.delete('/connections/:provider', PortalConnectionsController.revoke);

// Projects engine
portalRouter.get('/projects', PortalProjectsController.list);
portalRouter.post('/projects', PortalProjectsController.create);
portalRouter.get('/projects/:id', PortalProjectsController.get);
portalRouter.delete('/projects/:id', PortalProjectsController.remove);

// Runs & deployment pipeline (Phase 3)
portalRouter.get('/runs', PortalRunsController.list);
portalRouter.get('/runs/:id', PortalRunsController.get);
portalRouter.post('/projects/:id/deploy', PortalRunsController.deploy);
portalRouter.post('/projects/:id/migrate', PortalRunsController.migrate);
portalRouter.post('/projects/:id/backup', PortalRunsController.backup);

// Integrations hub & Offboarding (Phase 4)
portalRouter.get('/integrations/status', PortalIntegrationsController.status);
portalRouter.post('/integrations/:provider/test', PortalIntegrationsController.test);
// Offboard is Director/Superadmin Human-Only (Rule 16 §4)
portalRouter.post('/clients/:id/offboard', superAdminOnlyMiddleware(), PortalIntegrationsController.offboard);



