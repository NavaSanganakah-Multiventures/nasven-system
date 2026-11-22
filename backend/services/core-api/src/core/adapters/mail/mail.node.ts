/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Mail adapter — node-vps runtime (Rule 18 §2)
 *
 * Exactly what ships today: nodemailer over SMTP, with a system master mailer
 * from `.env` and an optional per-organisation SMTP server whose password is
 * stored encrypted in `organization_smtp_settings`.
 *
 * This is the reason SMTP stays viable at all: on the VPS there is a real,
 * long-lived process and a real local mail server at 127.0.0.1.
 */

import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env';
import { db } from '../../db/pool';
import { CryptoEngine } from '../../security/crypto';
import type { MailAdapter, MailMessage, MailResult } from './index';

interface ResolvedTransport {
  transporter: Transporter;
  from: string;
}

export class NodeMailAdapter implements MailAdapter {
  private masterTransporter: Transporter | null = null;

  private getMasterTransporter(): Transporter {
    if (!this.masterTransporter) {
      this.masterTransporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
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
        const transporter = nodemailer.createTransport({
          host: s.host,
          port: Number(s.port),
          secure: Boolean(s.secure),
          auth: { user: authUser, pass },
        });
        const from = s.from_name ? `"${s.from_name}" <${s.from_email}>` : s.from_email;
        return { transporter, from };
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(
        `[MAILER] Custom SMTP lookup failed for org ${orgId || 'system'}: ${message}. ` +
          'Falling back to the system master mailer.'
      );
    }

    const from = `"${env.SMTP_FROM_NAME}" <${env.SMTP_FROM_EMAIL}>`;
    return { transporter: this.getMasterTransporter(), from };
  }

  public async send(message: MailMessage): Promise<MailResult> {
    // Dev convenience: no credentials configured and not production.
    if (
      !env.SMTP_USER &&
      !env.SMTP_PASS &&
      env.NODE_ENV !== 'production' &&
      !message.orgId
    ) {
      console.log('\n--- [SIMULATED EMAIL DISPATCH] ---');
      console.log(`To: ${message.to}`);
      console.log(`Subject: ${message.subject}`);
      console.log(
        `Body Snippet: ${
          message.text || message.html.replace(/<[^>]*>?/gm, '').slice(0, 150)
        }...`
      );
      console.log('----------------------------------\n');
      return { success: true, messageId: `sim_${Date.now()}`, simulated: true };
    }

    try {
      const { transporter, from } = await this.resolveTransport(message.orgId);
      const info = await transporter.sendMail({
        from: message.fromEmail
          ? `"${message.fromName || 'NASVEN'}" <${message.fromEmail}>`
          : from,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
        replyTo: message.replyTo,
      });
      return { success: true, messageId: info.messageId };
    } catch (err) {
      const message2 = err instanceof Error ? err.message : String(err);
      console.error(`[MAILER-ERROR] Failed to send email to ${message.to}:`, message2);
      // In dev, avoid blocking workflows if the external mail server is down.
      if (env.NODE_ENV !== 'production') {
        return { success: true, messageId: `err_sim_${Date.now()}`, simulated: true };
      }
      throw err;
    }
  }
}
