/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — route wiring (mounted at /api/v1/astrology/astrologers).
 *
 * Order matters: literal owner/admin routes are registered before `/:id` so
 * "me" and "admin" are never parsed as an astrologer UUID.
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { AstrologersController } from './astrologers.controller';
import { AstrologerPortalController } from './astrologer-portal.controller';
import { AstrologerServiceController } from './astrologer-service.controller';
import { AstrologersAdminController } from './astrologers.admin.controller';

export const astrologersRouter = new Hono();

// Superadmin verification, commission, suspension & review moderation.
astrologersRouter.get(
  '/admin',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologersAdminController.list
);
astrologersRouter.get(
  '/admin/reviews',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologersAdminController.listReviews
);
astrologersRouter.patch(
  '/admin/reviews/:id',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologersAdminController.updateReview
);
astrologersRouter.patch(
  '/admin/:id',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologersAdminController.update
);

// Astrologer portal (Bearer JWT).
astrologersRouter.get('/me', authMiddleware, AstrologerPortalController.getProfile);
astrologersRouter.put('/me', authMiddleware, AstrologerPortalController.upsertProfile);
astrologersRouter.get('/me/appointments', authMiddleware, AstrologerPortalController.listAppointments);
astrologersRouter.patch(
  '/me/appointments/:id',
  authMiddleware,
  AstrologerPortalController.updateAppointment
);
astrologersRouter.get('/me/services', authMiddleware, AstrologerServiceController.list);
astrologersRouter.post('/me/services', authMiddleware, AstrologerServiceController.create);
astrologersRouter.patch('/me/services/:id', authMiddleware, AstrologerServiceController.update);
astrologersRouter.delete('/me/services/:id', authMiddleware, AstrologerServiceController.remove);
astrologersRouter.get('/me/slots', authMiddleware, AstrologerServiceController.getSlots);
astrologersRouter.put('/me/slots', authMiddleware, AstrologerServiceController.putSlots);
astrologersRouter.get('/me/time-off', authMiddleware, AstrologerServiceController.getTimeOff);
astrologersRouter.put('/me/time-off', authMiddleware, AstrologerServiceController.putTimeOff);

// Yajaman review submission (Bearer JWT; one review per appointment, upsert).
astrologersRouter.post('/reviews', authMiddleware, AstrologersController.submitReview);

// Public discovery & availability.
astrologersRouter.get('/', AstrologersController.list);
astrologersRouter.get('/:id/availability', AstrologersController.availability);
astrologersRouter.get('/:id', AstrologersController.detail);
