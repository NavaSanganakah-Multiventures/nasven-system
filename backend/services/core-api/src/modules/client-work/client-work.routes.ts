/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work router barrel: /admin/* (central core, superadmin-only) and
 * /portal/* (org-scoped client self-service). See plan/platform-client-
 * admin-architecture.md for the three-layer model.
 */

import { Hono } from 'hono';
import { clientWorkAdminRouter } from './client-work.admin.routes';
import { clientWorkPortalRouter } from './client-work.portal.routes';

export const clientWorkRouter = new Hono();
clientWorkRouter.route('/admin', clientWorkAdminRouter);
clientWorkRouter.route('/portal', clientWorkPortalRouter);
