/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Routes (mounted at /api/v1/astrology)
 * Ported from astrology-api reference (Cloudflare Functions) to core-api Hono.
 * Enhanced with authentic Parashari, Jaimini, KP, Tajika & Muhurta engines.
 *
 * Every calculation route here requires a real credential (Bearer JWT or
 * x-api-key). Logged-out visitors use the public /api/v1/public/astrology
 * namespace instead, so this product API can never be called anonymously.
 *
 * Rule 12 compliant: Sub-250 lines.
 */

import { Hono } from 'hono';
import { astrologyAuthMiddleware, astrologyUserMiddleware } from './astrology-auth.middleware';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { AstrologyProfileController } from './profile.controller';
import { AstrologyPlansController } from './plans.controller';
import { AstrologyKundliController } from './kundli.controller';
import { AstrologyReportErrorController } from './report-error.controller';
import { NotificationsController } from './notifications.controller';
import { AstrologyBillingController } from './billing.controller';
import { AstrologyZohoBillingController } from './billing-zoho.controller';
import { AstrologyConsultationsController } from './consultations.controller';
import { AstrologyConsultationsAdminController } from './consultations.admin.controller';
import { LiveKitCallController } from '../telephony/livekit.controller';
import { astrologersRouter } from './astrologers.routes';
import { registerCalculationRoutes } from './astrology.calculation-routes';

export const astrologyRouter = new Hono();

// Public routes (no credentials)
astrologyRouter.get('/plans', AstrologyPlansController.list);
astrologyRouter.get('/billing/products', AstrologyBillingController.products);
astrologyRouter.post('/admin/report-error', AstrologyReportErrorController.report);

// Dashboard user routes (Bearer JWT only).
// Login / register / refresh / logout live exclusively at the central
// `/api/v1/auth/*` gateway (Rule 02 §5.3). `/profile` is astrology's own
// extension data, not an auth endpoint.
astrologyRouter.post('/billing/checkout', astrologyUserMiddleware, AstrologyBillingController.checkout);
astrologyRouter.post('/billing/verify', astrologyUserMiddleware, AstrologyBillingController.verify);
astrologyRouter.post('/billing/subscribe', astrologyUserMiddleware, AstrologyBillingController.subscribe);
astrologyRouter.post('/billing/subscribe/verify', astrologyUserMiddleware, AstrologyBillingController.verifySubscription);
astrologyRouter.get('/billing/status', astrologyUserMiddleware, AstrologyBillingController.status);
astrologyRouter.post('/billing/subscriptions/:id/cancel', astrologyUserMiddleware, AstrologyBillingController.cancelSubscription);
astrologyRouter.post('/billing/zoho/subscribe', astrologyUserMiddleware, AstrologyZohoBillingController.subscribe);
astrologyRouter.post('/billing/zoho/checkout', astrologyUserMiddleware, AstrologyZohoBillingController.checkout);
astrologyRouter.post('/billing/zoho/verify', astrologyUserMiddleware, AstrologyZohoBillingController.verify);
astrologyRouter.get('/profile', astrologyUserMiddleware, AstrologyProfileController.profile);
astrologyRouter.post('/profile/api-key/regenerate', astrologyUserMiddleware, AstrologyProfileController.regenerateApiKey);
astrologyRouter.post('/kundli', astrologyUserMiddleware, AstrologyKundliController.save);
astrologyRouter.get('/kundli', astrologyUserMiddleware, AstrologyKundliController.list);
astrologyRouter.delete('/kundli/:id', astrologyUserMiddleware, AstrologyKundliController.remove);

// Push notifications & in-app feed (Bearer JWT)
astrologyRouter.post('/notifications/token', astrologyUserMiddleware, NotificationsController.registerToken);
astrologyRouter.get('/notifications', astrologyUserMiddleware, NotificationsController.list);
astrologyRouter.patch('/notifications/:id/read', astrologyUserMiddleware, NotificationsController.markRead);
astrologyRouter.post('/notifications/read-all', astrologyUserMiddleware, NotificationsController.markAllRead);

// Calculation routes — strict: x-api-key OR Bearer JWT + monthly quota.
// No credential → 401 MISSING_CREDENTIALS (anonymous tools use /api/v1/public).
registerCalculationRoutes(astrologyRouter, astrologyAuthMiddleware);

// Consultancy & Appointment Bookings (Guest + Authenticated + Superadmin)
astrologyRouter.route('/astrologers', astrologersRouter);
astrologyRouter.get('/consultations/services', AstrologyConsultationsController.services);
astrologyRouter.get('/consultations/availability', AstrologyConsultationsController.availability);
astrologyRouter.post('/consultations', AstrologyConsultationsController.create);
astrologyRouter.get('/consultations/track/:token', AstrologyConsultationsController.track);
astrologyRouter.get('/consultations/mine', astrologyUserMiddleware, AstrologyConsultationsController.mine);
astrologyRouter.post('/consultations/:id/call/token', astrologyUserMiddleware, LiveKitCallController.token);
astrologyRouter.post('/consultations/:id/call/end', astrologyUserMiddleware, LiveKitCallController.end);
astrologyRouter.post('/consultations/:id/checkout', AstrologyConsultationsAdminController.checkout);
astrologyRouter.post('/consultations/:id/verify-payment', AstrologyConsultationsAdminController.verifyPayment);
astrologyRouter.get(
  '/consultations/admin',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologyConsultationsAdminController.adminList
);
astrologyRouter.patch(
  '/consultations/admin/:id',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologyConsultationsAdminController.adminUpdate
);
