/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public Site Routes — no authentication. CORS middleware already whitelists
 * nasven.com and *.nasven.com, so the static site calls these directly.
 */

import { Hono } from 'hono';
import { PublicSiteController } from './public.controller';
import { PublicAstrologyController } from './public-astrology.controller';

export const publicRouter = new Hono();

publicRouter.post('/inquiry', PublicSiteController.submitInquiry);
publicRouter.post('/auth/otp/send', PublicSiteController.sendOtp);
publicRouter.post('/auth/otp/verify', PublicSiteController.verifyOtp);

// Public, cached, read-only astrology data for the website, homepage widget and
// crawlers. Deliberately separate from the metered /api/v1/astrology/* product:
// no auth, no quota, no database writes.
publicRouter.get('/astrology/panchang', PublicAstrologyController.panchang);
publicRouter.get('/astrology/muhurat/today', PublicAstrologyController.muhuratToday);
