/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Admin Error Report Controller
 * Reference used MailChannels (third-party). Per Rule 02/03 this port uses the
 * in-house SMTP gateway (MailerService) — no third-party email dependency.
 *
 * This endpoint is intentionally reachable without a session (it exists for
 * browser error telemetry, including logged-out pages), so it must not be an
 * unauthenticated mail-bomb: fields are capped and single-lined, the HTML
 * body is escaped, and repeat reports from one IP throttle through the same
 * durable limiter the login flows use (5 reports / 15 min, then locked out).
 */

import { Context } from 'hono';
import { env } from '../../core/config/env';
import { integrations } from '../../core/config/env.integrations';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';
import { MailerService } from '../../core/email/mailer.service';
import { fail, successWithMessage } from './controller-utils';
import { resolveIpAddress } from './usage.service';

export interface ErrorReportInput {
  message?: string;
  source?: string;
  lineno?: number;
  colno?: number;
  errorStack?: string;
  userAgent?: string;
  url?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Single-line, length-capped text field (also safe for the email subject). */
function cleanField(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/[\r\n]+/g, ' ').trim().slice(0, max) : '';
}

function cleanCount(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? String(Math.trunc(value))
    : '-';
}

export class AstrologyReportErrorController {
  public static async report(c: Context) {
    const body = (await c.req.json<Record<string, any>>().catch(() => null)) as ErrorReportInput | null;
    if (!body || typeof body !== 'object') {
      return fail(c, 'INVALID_JSON', 'Request body must be valid JSON.', 400);
    }

    const rateKey = `astro-report:${resolveIpAddress(c)}`;
    const lock = await LoginRateLimiter.checkLockout(rateKey);
    if (lock.locked) {
      return fail(c, 'RATE_LIMITED', 'Too many error reports. Please try again later.', 429);
    }

    const message = cleanField(body.message, 500) || 'unknown';
    const source = cleanField(body.source, 300) || 'unknown';
    const url = cleanField(body.url, 500) || 'unknown';
    const userAgent = cleanField(body.userAgent, 300) || 'unknown';
    const errorStack =
      typeof body.errorStack === 'string' ? body.errorStack.slice(0, 4000) : 'not provided';

    const text =
      `An error occurred on the platform.\n\n` +
      `URL: ${url}\n` +
      `Message: ${message}\n` +
      `Source: ${source} (Line: ${cleanCount(body.lineno)}, Col: ${cleanCount(body.colno)})\n\n` +
      `Stack Trace:\n${errorStack}\n\n` +
      `User Agent: ${userAgent}`;

    const adminEmail = integrations.adminEmail() || env.SMTP_FROM_EMAIL;
    const result = await MailerService.sendMail({
      to: adminEmail,
      subject: `System Error Alert on ${url}`,
      html: `<pre>${escapeHtml(text)}</pre>`,
      text,
      fromName: 'Astrology NASA Error Reporter',
    });

    if (!result.success) {
      return fail(c, 'REPORT_FAILED', 'Failed to send error report email.', 502);
    }

    // Count accepted reports toward the throttle (5 per window, then lockout).
    await LoginRateLimiter.recordFailure(rateKey);

    return successWithMessage(c, 'Error reported to admin.', { simulated: result.simulated || false });
  }
}
