/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public OAuth 2.0 & OpenID Connect (OIDC) endpoints, mounted at `/api/v1/oauth`.
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { OAuthController } from './oauth.controller';
import { OidcController } from './oidc.controller';

export const oauthRouter = new Hono();

oauthRouter.get('/.well-known/openid-configuration', OidcController.discovery);
oauthRouter.get('/jwks', OidcController.jwks);
oauthRouter.get('/authorize', OAuthController.authorize);
oauthRouter.post('/token', OAuthController.token);
oauthRouter.get('/userinfo', authMiddleware, OidcController.userinfo);
oauthRouter.get('/logout', OidcController.logout);
