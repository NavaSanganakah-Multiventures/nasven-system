/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Hosting Panel Router
 * All panel endpoints are protected by Superadmin (OWNER) JWT.
 */

import { Hono } from 'hono';
import { HostingController } from './hosting.controller';
import { HostingCertificatesController } from './hosting.certificates.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const hostingRouter = new Hono();

// Every hosting-panel route requires an authenticated OWNER (Superadmin)
hostingRouter.use('*', authMiddleware, rbacMiddleware(['OWNER']));

// Domains registry
hostingRouter.get('/domains', HostingController.listDomains);
hostingRouter.post('/domains', HostingController.addDomain);
hostingRouter.put('/domains/:id', HostingController.updateDomain);
hostingRouter.delete('/domains/:id', HostingController.deleteDomain);

// Certificate management
hostingRouter.post('/domains/:id/certificate', HostingCertificatesController.uploadCertificate);

// Caddy generation / apply / status
hostingRouter.get('/caddyfile', HostingController.previewCaddyfile);
hostingRouter.post('/apply', HostingCertificatesController.applyConfiguration);
hostingRouter.get('/status', HostingCertificatesController.getStatus);