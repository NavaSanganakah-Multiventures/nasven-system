/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public OAuth 2.0 endpoints, mounted at `/api/v1/oauth`.
 *
 * `/authorize` is a browser endpoint (302 in and out) and `/token` is a
 * server-to-server endpoint. Client registration is deliberately absent here;
 * it lives on the superadmin-only `/api/v1/admin/auth` router.
 */

import { Hono } from 'hono';
import { OAuthController } from './oauth.controller';

export const oauthRouter = new Hono();

oauthRouter.get('/authorize', OAuthController.authorize);
oauthRouter.post('/token', OAuthController.token);
