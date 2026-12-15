/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public OAuth 2.0 & OpenID Connect (OIDC) endpoints, mounted at `/api/v1/oauth`.
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { ssoAttachCookieMiddleware } from '../../middlewares/sso-cookie.middleware';
import { OAuthController } from './oauth.controller';
import { OidcController } from './oidc.controller';

export const oauthRouter = new Hono();

oauthRouter.get('/.well-known/openid-configuration', OidcController.discovery);
oauthRouter.get('/jwks', OidcController.jwks);
oauthRouter.get('/authorize', OAuthController.authorize);
// Attach the HttpOnly SSO cookies so browser OIDC clients (astrology,
// vartalekh, consult) can refresh via cookie instead of persisting the
// refresh token in localStorage. Server-side confidential clients simply
// ignore Set-Cookie.
oauthRouter.post('/token', ssoAttachCookieMiddleware, OAuthController.token);
oauthRouter.get('/userinfo', authMiddleware, OidcController.userinfo);
oauthRouter.get('/logout', OidcController.logout);
