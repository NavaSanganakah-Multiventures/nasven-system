/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * System & Migration Router
 */

import { Hono } from 'hono';
import { SystemController } from './system.controller';
import { TenantVerificationController } from './tenant-verification.controller';
import { BackupController } from './backup.controller';
import { CronController } from './cron.controller';
import { schedulerAuthMiddleware, schedulerBodyGuard } from '../../middlewares/scheduler-auth.middleware';
import { authMiddleware, optionalAuthMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware, adminIpGuardMiddleware } from '../../middlewares/rbac.middleware';

export const systemRouter = new Hono();

// Status can be inspected only by authorized Superadmins
systemRouter.get('/migrations/status', authMiddleware, superAdminOnlyMiddleware(), SystemController.getMigrationStatus);

// Scheduler-driven internal endpoints. Protected by schedulerAuthMiddleware (secret or Google OIDC), so
// Cloud Scheduler can call them without a user JWT or an admin IP allowlist.
systemRouter.post('/internal/cron/outbox-tick', schedulerAuthMiddleware, schedulerBodyGuard, CronController.outboxTick);

// Migration execution (protected by X-Migration-Secret or Superadmin JWT + IP Guard)
systemRouter.post('/migrations/apply', adminIpGuardMiddleware(), optionalAuthMiddleware, SystemController.applyMigrations);

// Sovereign Backup & Disaster Recovery (Superadmin-only)
systemRouter.get('/backups/status', authMiddleware, superAdminOnlyMiddleware(), BackupController.getStatus);
systemRouter.get('/backups', authMiddleware, superAdminOnlyMiddleware(), BackupController.listSnapshots);
systemRouter.post('/backups/trigger', authMiddleware, superAdminOnlyMiddleware(), BackupController.triggerBackup);

// Tenant directory inspection (protected by Superadmin strictly)
systemRouter.get('/tenants', authMiddleware, superAdminOnlyMiddleware(), SystemController.listTenants);

// New school/gurukul organization onboarding (Superadmin-only, enforced in controller)
systemRouter.post('/tenants', authMiddleware, superAdminOnlyMiddleware(), SystemController.createTenant);

// Multi-Org SaaS verification lifecycle (Superadmin-only, enforced in controllers)
systemRouter.get('/tenants/pending', authMiddleware, superAdminOnlyMiddleware(), TenantVerificationController.listPending);
systemRouter.post('/tenants/:id/verify', authMiddleware, superAdminOnlyMiddleware(), TenantVerificationController.verify);
systemRouter.post('/tenants/:id/reject', authMiddleware, superAdminOnlyMiddleware(), TenantVerificationController.reject);
systemRouter.post('/tenants/:id/suspend', authMiddleware, superAdminOnlyMiddleware(), TenantVerificationController.suspend);
systemRouter.post('/tenants/:id/activate', authMiddleware, superAdminOnlyMiddleware(), TenantVerificationController.activate);
