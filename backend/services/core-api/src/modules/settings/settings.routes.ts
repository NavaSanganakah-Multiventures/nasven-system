/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Settings Router (Custom SMTP Server & Enterprise Config)
 * Sub-250 Lines Modular Architecture
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';
import { featureGate } from '../../middlewares/subscription.middleware';
import { SmtpSettingsController } from './smtp-settings.controller';

export const settingsRouter = new Hono();

settingsRouter.use('*', authMiddleware);

// Custom SMTP Settings (Enterprise Feature Gated)
settingsRouter.get('/smtp', rbacMiddleware(['OWNER', 'ADMIN']), SmtpSettingsController.getSmtpSettings);
settingsRouter.post('/smtp', rbacMiddleware(['OWNER', 'ADMIN']), featureGate('custom_smtp_server'), SmtpSettingsController.saveSmtpSettings);
settingsRouter.post('/smtp/test', rbacMiddleware(['OWNER', 'ADMIN']), featureGate('custom_smtp_server'), SmtpSettingsController.testSmtpConnection);
settingsRouter.delete('/smtp', rbacMiddleware(['OWNER', 'ADMIN']), SmtpSettingsController.deleteSmtpSettings);

