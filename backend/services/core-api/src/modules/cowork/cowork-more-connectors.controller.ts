/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork additional connectors controller (Gmail, Google Drive, Slack, GitHub, Notion).
 */
import { Context } from 'hono';
import * as more from './cowork-more-connectors';
import * as docsMod from './cowork-more-connector-docs';
import { recordUsage } from './cowork-usage.service';
import { CoworkError } from './cowork.types';
import { fail, ok, oauthStateCookie, userId } from './cowork-http';
import { integrations } from '../../core/config/env.integrations';
import { CryptoEngine } from '../../core/security/crypto';
import { env } from '../../core/config/env';

const STATE_COOKIE = 'cowork_oauth_state';

/** Per-provider cookie name: GitHub/Gmail/... flows must not overwrite each
 *  other's state (a shared name caused "State verification failed"). */
function stateCookieName(provider: string): string {
  return `${STATE_COOKIE}_${provider}`;
}

function isProvider(value: string): value is more.MoreConnectorProvider {
  return more.MORE_CONNECTOR_PROVIDERS.includes(value as more.MoreConnectorProvider);
}

function htmlPage(c: Context, title: string, body: string, status = 200) {
  c.header('Content-Security-Policy', "default-src 'none'");
  return c.html(
    '<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><title>' + title + '</title></head>' +
      '<body style="font-family:sans-serif;padding:40px;text-align:center;background:#f7f6f3;color:#211d18">' + body + '</body></html>',
    status as 200 | 400 | 502
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export class CoworkMoreConnectorsController {
  public static async start(c: Context) {
    try {
      const provider = c.req.param('provider') ?? '';
      if (!isProvider(provider)) throw new CoworkError(400, 'INVALID_INPUT', 'Connector invalid hai');
      if (!more.moreConnectorConfigured(provider)) {
        throw new CoworkError(503, 'NOT_CONFIGURED', more.moreConnectorName(provider) + ' configured nahi hai');
      }
      const state = await more.createMoreConnectorState(userId(c), provider);
      c.header('Set-Cookie', oauthStateCookie(c, stateCookieName(provider), CryptoEngine.sha256(state), env.NODE_ENV === 'production'));
      const authorizeUrl = more.buildMoreConnectorAuthorizeUrl(provider, state);
      if (c.req.query('format') === 'json') return ok(c, { authorizeUrl });
      return c.redirect(authorizeUrl, 302);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async callback(c: Context) {
    const providerParam = c.req.param('provider') ?? '';
    const page = (title: string, body: string, status = 200) => htmlPage(c, title, body, status);
    try {
      if (!isProvider(providerParam)) return page('Connector error', '<p>Invalid connector</p>', 400);
      const provider = providerParam;
      const state = c.req.query('state');
      const cookieHeader = c.req.header('cookie') ?? '';
      const cookieMatch = cookieHeader.match(new RegExp('(?:^|;\\s*)' + stateCookieName(provider) + '=([^;]+)'));
      const cookieHash = cookieMatch ? decodeURIComponent(cookieMatch[1].trim()) : '';
      if (!state || !CryptoEngine.safeSecretEqual(cookieHash, CryptoEngine.sha256(state))) {
        return page('Connector error', '<p>State verification failed.</p>', 400);
      }
      const userIdFromState = await more.consumeMoreConnectorState(state, provider);
      if (!userIdFromState) return page('Connector error', '<p>State expired or invalid.</p>', 400);
      const code = c.req.query('code');
      if (!code) return page('Connector error', '<p>Missing code.</p>', 400);
      const tokens = await more.exchangeMoreConnectorCode(provider, code);
      await more.upsertMoreConnection(userIdFromState, provider, tokens);
      await recordUsage({ userId: userIdFromState, eventType: 'connector_connected', metadata: { provider } });
      const front = integrations.coworkFrontendUrl();
      if (front) return c.redirect(front + '/cowork?cowork=connected', 302);
      return page('Connected', '<h1>' + more.moreConnectorName(provider) + ' connected</h1>');
    } catch (e) {
      const raw = e instanceof CoworkError ? e.message : 'Connector callback failed';
      return page('Connector error', '<p>' + raw + '</p>', 503);
    }
  }

  public static async disconnect(c: Context) {
    try {
      const provider = c.req.param('provider') ?? '';
      if (!isProvider(provider)) throw new CoworkError(400, 'INVALID_INPUT', 'Connector invalid hai');
      await more.deleteMoreConnection(userId(c), provider);
      await recordUsage({ userId: userId(c), eventType: 'connector_disconnected', metadata: { provider } });
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async documents(c: Context) {
    try {
      const provider = c.req.param('provider') ?? '';
      if (!isProvider(provider)) throw new CoworkError(400, 'INVALID_INPUT', 'Connector invalid hai');
      const uid = userId(c);
      const query = c.req.query('query') ?? '';
      const maxRaw = c.req.query('max');
      const max = maxRaw === undefined ? 20 : Number(maxRaw);
      if (!Number.isFinite(max)) throw new CoworkError(400, 'INVALID_INPUT', 'max number hona chahiye');
      let docs: any;
      switch (provider) {
        case 'gmail': docs = await docsMod.fetchGmailDocuments(uid, query, max); break;
        case 'google_drive': docs = await docsMod.fetchGoogleDriveDocuments(uid, query, max); break;
        case 'slack': docs = await docsMod.fetchSlackDocuments(uid, c.req.query('channel') ?? '', max); break;
        case 'github': docs = await docsMod.fetchGitHubDocuments(uid, '', max); break;
        case 'notion': docs = await docsMod.fetchNotionDocuments(uid, query, max); break;
      }
      return ok(c, docs);
    } catch (e) {
      return fail(c, e);
    }
  }
}
