/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * System & Migration Router
 */

import { Hono } from 'hono';
import { SystemController } from './system.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const systemRouter = new Hono();

// Status can be inspected by authorized administrators
systemRouter.get('/migrations/status', SystemController.getMigrationStatus);

// Migration execution (protected by X-Migration-Secret)
systemRouter.post('/migrations/apply', SystemController.applyMigrations);

// Tenant directory inspection (protected by Superadmin)
systemRouter.get('/tenants', authMiddleware, rbacMiddleware(['OWNER']), SystemController.listTenants);

// New school/gurukul organization onboarding (Superadmin-only, enforced in controller)
systemRouter.post('/tenants', authMiddleware, SystemController.createTenant);
