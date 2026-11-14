/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public Site Routes — no authentication. CORS middleware already whitelists
 * nasven.com and *.nasven.com, so the static site calls these directly.
 */

import { Hono } from 'hono';
import { PublicSiteController } from './public.controller';

export const publicRouter = new Hono();

publicRouter.post('/inquiry', PublicSiteController.submitInquiry);
publicRouter.post('/auth/otp/send', PublicSiteController.sendOtp);
publicRouter.post('/auth/otp/verify', PublicSiteController.verifyOtp);
