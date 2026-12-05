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
import { AstrologyAuthController } from './auth.controller';
import { AstrologyPlansController } from './plans.controller';
import { AstrologyKundliController } from './kundli.controller';
import { AstrologyReportErrorController } from './report-error.controller';
import { AstrologyBillingController } from './billing.controller';
import { AstrologyConsultationsController } from './consultations.controller';
import { AstrologyConsultationsAdminController } from './consultations.admin.controller';
import { registerCalculationRoutes } from './astrology.calculation-routes';

export const astrologyRouter = new Hono();

// Public routes (no credentials)
astrologyRouter.get('/plans', AstrologyPlansController.list);
astrologyRouter.get('/billing/products', AstrologyBillingController.products);
astrologyRouter.post('/auth/register', AstrologyAuthController.register);
astrologyRouter.post('/auth/login', AstrologyAuthController.login);
astrologyRouter.post('/admin/report-error', AstrologyReportErrorController.report);

// Dashboard user routes (Bearer JWT only)
astrologyRouter.post('/billing/checkout', astrologyUserMiddleware, AstrologyBillingController.checkout);
astrologyRouter.post('/billing/verify', astrologyUserMiddleware, AstrologyBillingController.verify);
astrologyRouter.post('/billing/subscribe', astrologyUserMiddleware, AstrologyBillingController.subscribe);
astrologyRouter.get('/auth/me', astrologyUserMiddleware, AstrologyAuthController.me);
astrologyRouter.post('/kundli', astrologyUserMiddleware, AstrologyKundliController.save);
astrologyRouter.get('/kundli', astrologyUserMiddleware, AstrologyKundliController.list);
astrologyRouter.delete('/kundli/:id', astrologyUserMiddleware, AstrologyKundliController.remove);

// Calculation routes — strict: x-api-key OR Bearer JWT + monthly quota.
// No credential → 401 MISSING_CREDENTIALS (anonymous tools use /api/v1/public).
registerCalculationRoutes(astrologyRouter, astrologyAuthMiddleware);

// Consultancy & Appointment Bookings (Guest + Authenticated + Superadmin)
astrologyRouter.get('/consultations/services', AstrologyConsultationsController.services);
astrologyRouter.get('/consultations/availability', AstrologyConsultationsController.availability);
astrologyRouter.post('/consultations', AstrologyConsultationsController.create);
astrologyRouter.get('/consultations/track/:token', AstrologyConsultationsController.track);
astrologyRouter.get('/consultations/mine', astrologyUserMiddleware, AstrologyConsultationsController.mine);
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
