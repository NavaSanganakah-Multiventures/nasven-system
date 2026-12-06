/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Admin-only authentication routes (`/api/v1/admin/auth`).
 *
 * These are deliberately separate from the shared `/api/v1/auth` gateway used
 * by astrology, account and yagya-ashram. No SSO cookie middleware runs here:
 * an admin console session must not silently sign the same browser into the
 * public portals, and a public session must never be enough for this console.
 */

import { Hono } from 'hono';
import { AdminAuthController } from './admin-auth.controller';
import { AuthController } from './auth.controller';
import { optionalAuthMiddleware } from '../../middlewares/auth.middleware';

export const adminAuthRouter = new Hono();

adminAuthRouter.post('/login', AdminAuthController.login);
adminAuthRouter.post('/2fa/verify', AdminAuthController.verifyTwoFactor);
adminAuthRouter.post('/2fa/resend', AdminAuthController.resendTwoFactor);
adminAuthRouter.post('/refresh', AdminAuthController.refresh);
adminAuthRouter.post('/logout', optionalAuthMiddleware, AuthController.logout);
