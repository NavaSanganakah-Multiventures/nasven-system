/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Mail adapter — workers runtime (Rule 18 §2)
 *
 * SMTP only. No OAuth, no provider REST API: the same nodemailer transport the
 * VPS uses, talking to a submission server over Cloudflare's TCP sockets.
 *
 * What actually differs from the VPS adapter, and why:
 *  - Port 25 is blocked on Workers. Submission ports 465 (implicit TLS) and
 *    587 (STARTTLS) work, so `SMTP_HOST` must be a public mail server (for
 *    example smtp.zoho.in:465), never 127.0.0.1 — a Worker has no localhost.
 *  - workerd refuses implicit TLS when nodemailer resolves the hostname to an
 *    IP first, and reports it as "cannot connect to the specified address".
 *    `getSocket` therefore opens the socket by name and hands it over.
 *  - `dns.resolve4` is not implemented locally, so `family: 4` avoids noisy
 *    warnings and hung lookups under `wrangler dev`.
 *
 * Per-organisation SMTP keeps working: if a tenant's server is reachable from
 * the public internet on 465/587, the same transport is built for it.
 */

import * as net from 'node:net';
import * as tls from 'node:tls';
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env';
import { db } from '../../db/pool';
import { CryptoEngine } from '../../security/crypto';
import { logger, sanitizeLogError } from '../../observability/logger';
import type { MailAdapter, MailMessage, MailResult } from './index';
import { requireMailboxAddress, type MailboxAddress } from './mailbox';

interface ResolvedTransport {
  transporter: Transporter;
  from: MailboxAddress;
}

interface TransportConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
}

/** Builds a Workers-safe transport: socket opened by hostname, IPv4 forced. */
function buildTransport(config: TransportConfig): Transporter {
  const { host, port, secure, user, pass } = config;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    family: 4,
    auth: user ? { user, pass } : undefined,
    tls: { rejectUnauthorized: true, servername: host },
    // Open the socket ourselves, by name — see the file header.
    getSocket(
      _options: unknown,
      callback: (err: Error | null, info: { connection: unknown; secured?: boolean } | false) => void
    ) {
      const socket = secure
        ? tls.connect({ host, port, servername: host, rejectUnauthorized: true })
        : net.connect({ host, port });

      socket.once(secure ? 'secureConnect' : 'connect', () => {
        callback(null, secure ? { connection: socket, secured: true } : { connection: socket });
      });
      socket.once('error', (error: Error) => callback(error, false));
    },
  } as Parameters<typeof nodemailer.createTransport>[0]);
}

export class WorkersMailAdapter implements MailAdapter {
  private masterTransporter: Transporter | null = null;

  private getMasterTransporter(): Transporter {
    if (!this.masterTransporter) {
      if (env.SMTP_HOST === '127.0.0.1' || env.SMTP_HOST === 'localhost') {
        throw new Error(
          '[MAIL-SMTP] SMTP_HOST is a loopback address. A Worker has no localhost — ' +
            'set a public submission server, e.g. smtp.zoho.in:465.'
        );
      }
      this.masterTransporter = buildTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        user: env.SMTP_USER || undefined,
        pass: env.SMTP_PASS || undefined,
      });
    }
    return this.masterTransporter;
  }

  /** Per-organisation SMTP if configured, otherwise the system master mailer. */
  public async resolveTransport(orgId?: string): Promise<ResolvedTransport> {
    try {
      const q = orgId
        ? 'SELECT * FROM organization_smtp_settings WHERE org_id = $1 AND is_active = TRUE LIMIT 1'
        : `SELECT * FROM organization_smtp_settings WHERE is_active = TRUE ORDER BY (org_id = '00000000-0000-0000-0000-000000000001') DESC, created_at ASC LIMIT 1`;
      const params = orgId ? [orgId] : [];
      const res = await db.query(q, params);

      if (res.rows.length > 0) {
        const s = res.rows[0];
        const pass = CryptoEngine.decryptAes256Gcm(s.auth_password_enc);
        const authUser =
          s.host && String(s.host).includes('zeptomail') && s.auth_user !== 'emailapikey'
            ? 'emailapikey'
            : s.auth_user;

        const transporter = buildTransport({
          host: String(s.host),
          port: Number(s.port),
          secure: Boolean(s.secure),
          user: authUser,
          pass,
        });
        const from = { address: s.from_email, name: s.from_name || undefined };
        return { transporter, from };
      }
    } catch (err) {
      logger.warn('mailer.custom_smtp_fallback', {
        org_id: orgId || 'system',
        error: sanitizeLogError(err),
      });
    }

    const from = { address: env.SMTP_FROM_EMAIL, name: env.SMTP_FROM_NAME };
    return { transporter: this.getMasterTransporter(), from };
  }

  public async send(message: MailMessage): Promise<MailResult> {
    const { transporter, from } = await this.resolveTransport(message.orgId);
    const info = await transporter.sendMail({
      from: message.fromEmail
        ? requireMailboxAddress(message.fromEmail, message.fromName || 'NASVEN')
        : requireMailboxAddress(from.address, from.name),
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      replyTo: message.replyTo,
    });
    return { success: true, messageId: info.messageId };
  }
}
