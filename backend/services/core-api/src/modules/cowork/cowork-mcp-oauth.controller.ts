/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * MCP OAuth 2.1 controller (extracted from cowork-integrations.controller,
 * Rule 12): browser-bound start (discovery + dynamic registration +
 * PKCE), the unauthenticated callback (state cookie + single-use state,
 * code exchange), and token disconnect. JWT routes are mounted on
 * coworkRouter; the callback lives on the OAuth router (no JWT).
 */

import { Context } from 'hono';
import * as integrations from './cowork-integrations.service';
import { integrations as envIntegrations } from '../../core/config/env.integrations';
import { env } from '../../core/config/env';
import { CryptoEngine } from '../../core/security/crypto';
import { CoworkError } from './cowork.types';
import { fail, oauthStateCookie, ok, param, userId } from './cowork-http';
import { integrationSecret } from './cowork-integration-secrets';
import {
  buildAuthorizeUrl,
  discoverMcpOAuth,
  exchangeOAuthCode,
  generatePkcePair,
  registerOAuthClient,
} from './cowork-mcp-oauth';
import {
  clearMcpOAuthTokens,
  consumeMcpOAuthState,
  createMcpOAuthState,
  saveMcpOAuthRegistration,
  saveMcpOAuthTokens,
  setMcpPkceVerifier,
} from './cowork-mcp-oauth-store';
import { recordUsage } from './cowork-usage.service';

const MCP_OAUTH_STATE_COOKIE = 'cowork_mcp_oauth_state';

function mcpOAuthPage(c: Context, title: string, bodyHtml: string, status = 200) {
  c.header('Content-Security-Policy', "default-src 'none'");
  return c.html(
    '<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><title>' + title + '</title></head>' +
      '<body style="font-family:sans-serif;padding:40px;text-align:center;background:#f7f6f3;color:#211d18">' + bodyHtml + '</body></html>',
    status as 200 | 400 | 502
  );
}

function mcpEscapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function mcpOAuthRedirectUri(serverId: string): string {
  return `${env.API_PUBLIC_URL}/api/v1/cowork/connectors/mcp/${serverId}/callback`;
}

export class CoworkMcpOAuthController {
  public static async startMcpOAuth(c: Context) {
    try {
      const server = await integrations.getMcpServer(userId(c), param(c, 'id'));
      const redirectUri = mcpOAuthRedirectUri(server.id);
      const discovery = await discoverMcpOAuth(server.url);
      let clientId = server.oauth_client_id ?? undefined;
      if (!clientId) {
        const reg = await registerOAuthClient(discovery, redirectUri);
        clientId = reg.clientId;
        await saveMcpOAuthRegistration(server.id, { clientId, clientSecret: reg.clientSecret, tokenEndpoint: discovery.tokenEndpoint });
      } else if (server.oauth_token_endpoint !== discovery.tokenEndpoint) {
        await saveMcpOAuthRegistration(server.id, { clientId, tokenEndpoint: discovery.tokenEndpoint });
      }
      const pair = generatePkcePair();
      await setMcpPkceVerifier(server.id, pair.verifier);
      const state = await createMcpOAuthState(userId(c), server.id);
      c.header('Set-Cookie', oauthStateCookie(c, MCP_OAUTH_STATE_COOKIE, CryptoEngine.sha256(state), env.NODE_ENV === 'production'));
      const authorizeUrl = buildAuthorizeUrl(discovery, { clientId, redirectUri, state, challenge: pair.challenge });
      if (c.req.query('format') === 'json') return ok(c, { authorizeUrl });
      return c.redirect(authorizeUrl, 302);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async disconnectMcpOAuth(c: Context) {
    try {
      const server = await integrations.getMcpServer(userId(c), param(c, 'id'));
      await clearMcpOAuthTokens(server.id);
      return ok(c, { disconnected: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  /** Browser callback (no JWT): state cookie + single-use state verify, then code exchange. */
  public static async callbackMcpOAuth(c: Context) {
    const serverId = c.req.param('id') ?? '';
    const page = (title: string, bodyHtml: string, status = 200) => mcpOAuthPage(c, title, bodyHtml, status);
    try {
      const state = c.req.query('state');
      const cookieHeader = c.req.header('cookie') ?? '';
      const cookieMatch = cookieHeader.match(new RegExp('(?:^|;\\s*)' + MCP_OAUTH_STATE_COOKIE + '=([^;]+)'));
      const cookieHash = cookieMatch ? decodeURIComponent(cookieMatch[1].trim()) : '';
      if (!state || !CryptoEngine.safeSecretEqual(cookieHash, CryptoEngine.sha256(state))) {
        return page('MCP OAuth error', '<p>State verification failed.</p>', 400);
      }
      const consumed = await consumeMcpOAuthState(state);
      if (!consumed || consumed.provider !== `mcp:${serverId}`) {
        return page('MCP OAuth error', '<p>State expired or invalid.</p>', 400);
      }
      const code = c.req.query('code');
      if (!code) return page('MCP OAuth error', '<p>Missing code.</p>', 400);
      const server = await integrations.getMcpServer(consumed.userId, serverId);
      const verifier = integrationSecret(server.oauth_pkce_verifier_encrypted);
      if (!verifier || !server.oauth_token_endpoint || !server.oauth_client_id) {
        return page('MCP OAuth error', '<p>OAuth jankari adhuri hai — phir se Connect karein.</p>', 400);
      }
      const tokens = await exchangeOAuthCode(server.oauth_token_endpoint, {
        code,
        clientId: server.oauth_client_id,
        clientSecret: integrationSecret(server.oauth_client_secret_encrypted),
        redirectUri: mcpOAuthRedirectUri(server.id),
        verifier,
      });
      await saveMcpOAuthTokens(server.id, tokens);
      await setMcpPkceVerifier(server.id, null);
      await recordUsage({ userId: consumed.userId, eventType: 'connector_connected', metadata: { provider: 'mcp_oauth' } });
      const front = envIntegrations.coworkFrontendUrl();
      if (front) return c.redirect(`${front}/cowork?cowork=connected`, 302);
      return page('MCP OAuth connected', '<h1>MCP OAuth connected</h1><p>Ab aap Cowork chat me is server ke tools istemal kar sakte hain.</p>');
    } catch (e) {
      const raw = e instanceof CoworkError ? e.message : 'MCP OAuth callback failed';
      return page('MCP OAuth error', `<p>${mcpEscapeHtml(raw)}</p>`, 503);
    }
  }
}
