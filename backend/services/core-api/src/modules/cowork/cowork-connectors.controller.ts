/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork connectors controller — Zoho Books OAuth (start/callback) and
 * invoices. The callback is browser-bound: start sets an HttpOnly cookie
 * whose hash must match the state hash on callback (linking-CSRF guard).
 */

import { Context } from 'hono';
import * as connectors from './cowork-connectors';
import * as moreConnectors from './cowork-more-connectors';
import { listZohoInvoices, saveZohoOrgId } from './cowork-zoho';
import { getZohoBillPdf, getZohoInvoicePdf } from './cowork-zoho-write';
import { resolveZohoOrgId, listZohoOrganizations } from './cowork-zoho-org';
import { integrations } from '../../core/config/env.integrations';
import { CryptoEngine } from '../../core/security/crypto';
import { env } from '../../core/config/env';
import { CoworkError } from './cowork.types';
import { recordUsage } from './cowork-usage.service';
import { fail, ok, oauthStateCookie, userId } from './cowork-http';

const STATE_COOKIE = 'cowork_zoauth_state';

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export class CoworkConnectorsController {
  public static async listConnectors(c: Context) {
    try {
      const conn = await connectors.getZohoConnection(userId(c));
      return ok(c, [
        {
          id: connectors.ZOHO_BOOKS_PROVIDER,
          name: 'ज़ोहो बुक्स',
          configured: connectors.zohoBooksConfigured(),
          connection: connectors.publicConnectionView(conn),
        },
        ...(await Promise.all(
          moreConnectors.MORE_CONNECTOR_PROVIDERS.map(async (provider) => ({
            id: provider,
            name: moreConnectors.moreConnectorName(provider),
            configured: moreConnectors.moreConnectorConfigured(provider),
            connection: moreConnectors.publicMoreConnectionView(await moreConnectors.getMoreConnection(userId(c), provider)),
            comingSoon: false,
          }))
        )),
      ]);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async startZohoBooks(c: Context) {
    try {
      if (!connectors.zohoBooksConfigured()) {
        throw new CoworkError(
          503,
          'NOT_CONFIGURED',
          'ज़ोहो बुक्स अभी सेट नहीं है (ZOHO_BOOKS_CLIENT_ID / ZOHO_BOOKS_CLIENT_SECRET)'
        );
      }
      const state = await connectors.createZohoState(userId(c));
      c.header('Set-Cookie', oauthStateCookie(c, STATE_COOKIE, CryptoEngine.sha256(state), env.NODE_ENV === 'production'));
      const authorizeUrl = connectors.buildZohoAuthorizeUrl(state);
      if (c.req.query('format') === 'json') return ok(c, { authorizeUrl });
      return c.redirect(authorizeUrl, 302);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async zohoCallback(c: Context) {
    c.header('Content-Security-Policy', "default-src 'none'");
    const page = (title: string, body: string, status = 200) =>
      c.html(
        `<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><title>${title}</title></head>` +
          `<body style="font-family:sans-serif;padding:40px;text-align:center;background:#f7f6f3;color:#211d18">${body}</body></html>`,
        status as 200 | 400 | 502
      );
    try {
      const state = c.req.query('state');
      // Browser binding: the cookie set at start must match this state.
      const cookieHeader = c.req.header('cookie') ?? '';
      const cookieMatch = cookieHeader.match(new RegExp(`(?:^|;\\s*)${STATE_COOKIE}=([^;]+)`));
      const cookieHash = cookieMatch ? decodeURIComponent(cookieMatch[1].trim()) : '';
      if (!state || !CryptoEngine.safeSecretEqual(cookieHash, CryptoEngine.sha256(state))) {
        return page(
          'ज़ोहो संयोजन',
          '<p>ब्राउज़र पुष्टि नहीं मिली। कृपया कोवर्क से फिर कनेक्ट करें।</p>',
          400
        );
      }
      const userIdFromState = await connectors.consumeZohoState(state);
      if (!userIdFromState) {
        return page(
          'ज़ोहो संयोजन',
          '<p>सुरक्षा कोड अमान्य या समाप्त हो गया है। कृपया कोवर्क से फिर कनेक्ट करें।</p>',
          400
        );
      }
      const code = c.req.query('code');
      if (!code) {
        return page('ज़ोहो संयोजन', '<p>ज़ोहो से कोड नहीं मिला। कृपया फिर प्रयास करें।</p>', 400);
      }
      const tokens = await connectors.exchangeZohoCode(code);
      await connectors.upsertZohoConnection(userIdFromState, tokens);
      await recordUsage({ userId: userIdFromState, eventType: 'connector_connected' });
      const front = integrations.coworkFrontendUrl();
      if (front) {
        return c.redirect(`${front}/cowork?cowork=connected`, 302);
      }
      return page(
        'ज़ोहो बुक्स जुड़ गया',
        '<h1>ज़ोहो बुक्स जुड़ गया</h1><p>अब आप कोवर्क पर लौटकर इनवॉयस देख सकते हैं।</p>'
      );
    } catch (e) {
      const raw = e instanceof CoworkError ? e.message : 'कनेक्शन में त्रुटि हुई';
      return page(
        'त्रुटि',
        `<p>${escapeHtml(raw)}</p><p>कृपया कोवर्क से फिर प्रयास करें।</p>`,
        502
      );
    }
  }

  public static async disconnectZohoBooks(c: Context) {
    try {
      await connectors.deleteZohoConnection(userId(c));
      await recordUsage({ userId: userId(c), eventType: 'connector_disconnected' });
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async saveZohoOrg(c: Context) {
    try {
      const body = (await c.req.json().catch(() => ({}))) as { organizationId?: unknown };
      const organizationId = typeof body.organizationId === 'string' ? body.organizationId.trim() : '';
      if (!/^\d{6,32}$/.test(organizationId)) {
        throw new CoworkError(400, 'INVALID_INPUT', 'organization_id अमान्य है');
      }
      const saved = await saveZohoOrgId(userId(c), organizationId);
      if (!saved) {
        throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स जुड़ा नहीं है — पहले कनेक्ट करें');
      }
      await recordUsage({
        userId: userId(c),
        eventType: 'connector_org_saved',
        metadata: { provider: connectors.ZOHO_BOOKS_PROVIDER },
      });
      return ok(c, { external_org_id: organizationId });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async listZohoOrganizations(c: Context) {
    try {
      return ok(c, await listZohoOrganizations(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async downloadZohoInvoicePdf(c: Context) {
    return CoworkConnectorsController.downloadZohoPdf(c, 'invoices');
  }

  public static async downloadZohoBillPdf(c: Context) {
    return CoworkConnectorsController.downloadZohoPdf(c, 'bills');
  }

  private static async downloadZohoPdf(c: Context, kind: 'invoices' | 'bills') {
    try {
      const uid = userId(c);
      const recordId = c.req.param('id') ?? '';
      const requestedOrg = (c.req.query('organization_id') ?? '').trim();
      const orgId = requestedOrg || (await resolveZohoOrgId(uid));
      if (!orgId) {
        throw new CoworkError(
          400,
          'INVALID_INPUT',
          'organization_id चाहिए — Connectors में संगठन चुनकर Save करें या आईडी लिखें'
        );
      }
      const pdf =
        kind === 'invoices'
          ? await getZohoInvoicePdf(uid, orgId, recordId)
          : await getZohoBillPdf(uid, orgId, recordId);
      const filename = `${kind === 'invoices' ? 'invoice' : 'bill'}-${recordId}.pdf`;
      return c.body(pdf.bytes.buffer as ArrayBuffer, 200, {
        'Content-Type': pdf.contentType || 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
      });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async listZohoInvoices(c: Context) {
    try {
      const pageNum = Number(c.req.query('page') ?? 1);
      const requestedOrg = (c.req.query('organization_id') ?? '').trim();
      // Empty input is fine: saved org wins, else a single-org token is
      // auto-detected (and saved) server-side.
      let orgId = requestedOrg || (await resolveZohoOrgId(userId(c)));
      if (!orgId) {
        // Distinguish "session expired" (409 with a reconnect message) and
        // upstream failures from the plain "pick an organization" guidance.
        const orgs = await listZohoOrganizations(userId(c));
        if (orgs.length !== 1) {
          throw new CoworkError(
            400,
            'INVALID_INPUT',
            'organization_id चाहिए — Connectors में संगठन चुनकर Save करें या आईडी लिखें'
          );
        }
        orgId = orgs[0].id;
        void saveZohoOrgId(userId(c), orgId).catch(() => undefined);
      }
      const invoices = await listZohoInvoices(
        userId(c),
        orgId,
        Number.isFinite(pageNum) && pageNum > 0 ? Math.floor(pageNum) : 1
      );
      await recordUsage({
        userId: userId(c),
        eventType: 'invoice_listed',
        metadata: { count: invoices.length },
      });
      return ok(c, invoices);
    } catch (e) {
      return fail(c, e);
    }
  }
}
