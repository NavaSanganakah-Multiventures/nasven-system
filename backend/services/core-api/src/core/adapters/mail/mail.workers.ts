/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Mail adapter — workers runtime (Rule 18 §2)
 *
 * Workers cannot speak SMTP: there is no local mail server, `node:tls` is only
 * partially supported, and an SMTP conversation would hold the request open for
 * seconds. So this adapter uses Zoho Mail's HTTPS API — one POST per email.
 *
 * Auth is OAuth 2.0 with a long-lived refresh token. The access token lives one
 * hour; it is cached in module scope and refreshed on demand.
 *
 * Endpoint shape (verify against Zoho's docs for your data centre):
 *   POST https://mail.zoho.{dc}/api/accounts/{accountId}/messages
 *   Authorization: Zoho-oauthtoken {access_token}
 *   { fromAddress, toAddress, subject, content, mailFormat }
 */

import { env } from '../../config/env';
import type { MailAdapter, MailMessage, MailResult } from './index';

interface CachedToken {
  token: string;
  expiresAt: number;
}

let cached: CachedToken | null = null;

export class WorkersMailAdapter implements MailAdapter {
  private dataCentre(): string {
    return (env.ZOHO_MAIL_DC || 'in').toLowerCase();
  }

  private accountsBase(): string {
    return `https://accounts.zoho.${this.dataCentre()}/oauth/v2/token`;
  }

  private mailBase(): string {
    return `https://mail.zoho.${this.dataCentre()}/api/accounts`;
  }

  private async accessToken(): Promise<string> {
    // 60s safety margin so a token never expires mid-request.
    if (cached && cached.expiresAt - 60_000 > Date.now()) return cached.token;

    const params = new URLSearchParams({
      refresh_token: env.ZOHO_REFRESH_TOKEN,
      grant_type: 'refresh_token',
      client_id: env.ZOHO_CLIENT_ID,
      client_secret: env.ZOHO_CLIENT_SECRET,
    });

    const res = await fetch(`${this.accountsBase()}?${params.toString()}`, {
      method: 'POST',
    });
    const body = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!res.ok || !body.access_token) {
      throw new Error(
        `[MAIL-ZOHO] Token refresh failed (${res.status}): ${body.error ?? 'no access_token'}`
      );
    }

    cached = {
      token: body.access_token,
      expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
    };
    return cached.token;
  }

  public async send(message: MailMessage): Promise<MailResult> {
    const accountId = env.ZOHO_MAIL_ACCOUNT_ID;
    if (!accountId) {
      throw new Error('[MAIL-ZOHO] ZOHO_MAIL_ACCOUNT_ID is not configured.');
    }

    // Per-organisation SMTP servers cannot be honoured over an HTTP API. The
    // organisation's branding is kept through fromName/fromEmail, but the
    // transport is always NASVEN's Zoho account.
    if (message.orgId) {
      console.warn(
        `[MAIL-ZOHO] org ${message.orgId} has custom SMTP settings; sending through the ` +
          'platform Zoho account instead (HTTP API cannot proxy arbitrary SMTP).'
      );
    }

    const token = await this.accessToken();
    const payload = {
      fromAddress: message.fromEmail || env.SMTP_FROM_EMAIL,
      toAddress: message.to,
      subject: message.subject,
      content: message.html,
      mailFormat: 'html',
    };

    const res = await fetch(`${this.mailBase()}/${accountId}/messages`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Zoho-oauthtoken ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const body = (await res.json().catch(() => ({}))) as {
      data?: { messageId?: string };
      status?: { code?: number; description?: string };
    };

    if (!res.ok || (body.status?.code !== undefined && body.status.code !== 200)) {
      throw new Error(
        `[MAIL-ZOHO] Send failed (${res.status}): ${
          body.status?.description ?? 'unknown error'
        }`
      );
    }

    return { success: true, messageId: body.data?.messageId };
  }
}
