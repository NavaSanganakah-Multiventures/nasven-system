/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Admin Error Report Controller
 * Reference used MailChannels (third-party). Per Rule 02/03 this port uses the
 * in-house SMTP gateway (MailerService) — no third-party email dependency.
 */

import { Context } from 'hono';
import { env } from '../../core/config/env';
import { MailerService } from '../../core/email/mailer.service';
import { fail, successWithMessage } from './controller-utils';

export interface ErrorReportInput {
  message?: string;
  source?: string;
  lineno?: number;
  colno?: number;
  errorStack?: string;
  userAgent?: string;
  url?: string;
}

export class AstrologyReportErrorController {
  public static async report(c: Context) {
    try {
      const body = (await c.req.json()) as ErrorReportInput;
      const { message, source, lineno, colno, errorStack, userAgent, url } = body;

      const adminEmail = process.env.ADMIN_EMAIL || env.SMTP_FROM_EMAIL;
      const text =
        `An error occurred on the platform.\n\n` +
        `URL: ${url || 'unknown'}\n` +
        `Message: ${message || 'unknown'}\n` +
        `Source: ${source || 'unknown'} (Line: ${lineno || '-'}, Col: ${colno || '-'})\n\n` +
        `Stack Trace:\n${errorStack || 'not provided'}\n\n` +
        `User Agent: ${userAgent || 'unknown'}`;

      const result = await MailerService.sendMail({
        to: adminEmail,
        subject: `System Error Alert on ${url || 'astrology module'}`,
        html: `<pre>${text}</pre>`,
        text,
        fromName: 'Astrology NASA Error Reporter',
      });

      if (!result.success) {
        return fail(c, 'REPORT_FAILED', 'Failed to send error report email.', 502);
      }

      return successWithMessage(c, 'Error reported to admin.', { simulated: result.simulated || false });
    } catch (err: any) {
      return fail(c, 'REPORT_FAILED', err.message, 500);
    }
  }
}