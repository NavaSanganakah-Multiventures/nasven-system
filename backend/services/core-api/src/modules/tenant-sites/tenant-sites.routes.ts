/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant Sites router — three isolated surfaces:
 *   /public   : unauthenticated read of published sites (wildcard renderer)
 *   /console  : tenant-scoped self-service, org comes from the JWT
 *   /ops      : platform operator review queue, superadmin only
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { TenantSitesController } from './tenant-sites.controller';

export const tenantSitesRouter = new Hono();

// Public renderer
tenantSitesRouter.get('/public/sites/:slug', TenantSitesController.getPublicSite);

// Tenant console
tenantSitesRouter.use('/console/*', authMiddleware);
tenantSitesRouter.get('/console/site', TenantSitesController.getConsoleSite);
tenantSitesRouter.put('/console/site', TenantSitesController.updateConsoleSite);
tenantSitesRouter.post('/console/site/publish', TenantSitesController.requestPublish);

// Platform operator
tenantSitesRouter.use('/ops/*', authMiddleware, superAdminOnlyMiddleware());
tenantSitesRouter.get('/ops/queue', TenantSitesController.listQueue);
tenantSitesRouter.post('/ops/queue/:id/decide', TenantSitesController.decideQueueItem);
