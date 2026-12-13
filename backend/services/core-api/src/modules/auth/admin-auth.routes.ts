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
import { OAuthClientController } from './oauth-clients.controller';
import { optionalAuthMiddleware, authMiddleware } from '../../middlewares/auth.middleware';
import { ssoClearAdminCookieMiddleware } from '../../middlewares/sso-cookie.middleware';

export const adminAuthRouter = new Hono();

adminAuthRouter.post('/login', AdminAuthController.login);
adminAuthRouter.post('/2fa/verify', AdminAuthController.verifyTwoFactor);
adminAuthRouter.post('/2fa/resend', AdminAuthController.resendTwoFactor);
adminAuthRouter.post('/refresh', AdminAuthController.refresh);
adminAuthRouter.post('/logout', optionalAuthMiddleware, ssoClearAdminCookieMiddleware, AuthController.logout);

// OAuth client registry (superadmin only; the controller re-checks the flag in
// the database, so a stale public session in the same browser is not enough).
adminAuthRouter.get('/oauth/clients', authMiddleware, OAuthClientController.list);
adminAuthRouter.post('/oauth/clients', authMiddleware, OAuthClientController.create);
adminAuthRouter.delete('/oauth/clients/:clientId', authMiddleware, OAuthClientController.deactivate);
