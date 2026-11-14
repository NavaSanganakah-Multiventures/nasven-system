/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public Site Controller — unauthenticated routes called by www.nasven.com
 *
 * Every error is returned in the shape the frontend already parses:
 *   { success: false, error: { code, message } }
 * and the frontend reads `error.message` first, falling back to `error`.
 */

import { Context } from 'hono';
import { CryptoEngine } from '../../core/security/crypto';
import { PublicSiteService } from './public.service';

function fail(c: Context, status: number, code: string, message: string) {
  return c.json({ success: false, error: { code, message } }, status as any);
}

/** Raw IP is never stored — only a hash, so an enquiry can be rate-checked without keeping personal data. */
function clientIpHash(c: Context): string | null {
  const ip =
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-real-ip') ||
    (c.req.header('x-forwarded-for') || '').split(',')[0].trim();
  return ip ? CryptoEngine.sha256(ip) : null;
}

export class PublicSiteController {
  public static async submitInquiry(c: Context) {
    let body: any;
    try {
      body = await c.req.json();
    } catch {
      return fail(c, 400, 'INVALID_JSON', 'Request body must be JSON.');
    }

    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) return fail(c, 400, 'NAME_REQUIRED', 'Your name is required.');
    if (!PublicSiteService.isEmail(body?.email)) {
      return fail(c, 400, 'EMAIL_INVALID', 'A valid email address is required.');
    }

    try {
      const saved = await PublicSiteService.createInquiry({
        name,
        email: body.email,
        organization: body.organization,
        subject: body.subject,
        message: body.message,
        source: 'nasven-site',
        ipHash: clientIpHash(c) || undefined,
        userAgent: c.req.header('user-agent') || undefined,
      });
      return c.json({ success: true, data: saved }, 201);
    } catch (err: any) {
      return fail(c, 500, 'INQUIRY_FAILED', err?.message || 'Could not save the enquiry.');
    }
  }

  public static async sendOtp(c: Context) {
    let body: any;
    try {
      body = await c.req.json();
    } catch {
      return fail(c, 400, 'INVALID_JSON', 'Request body must be JSON.');
    }
    if (!PublicSiteService.isEmail(body?.email)) {
      return fail(c, 400, 'EMAIL_INVALID', 'A valid email address is required.');
    }

    try {
      const result = await PublicSiteService.sendOtp(body.email.trim().toLowerCase());
      if (!result.ok) {
        if (result.code === 'RATE_LIMITED') {
          return fail(c, 429, 'RATE_LIMITED', 'A code was sent recently. Please wait a minute before asking again.');
        }
        return fail(c, 503, 'MAIL_UNAVAILABLE', 'Email delivery is not configured on this server yet. Please write to us through the contact form instead.');
      }
      return c.json({ success: true, data: result.data });
    } catch (err: any) {
      return fail(c, 500, 'OTP_SEND_FAILED', err?.message || 'Could not send the code.');
    }
  }

  public static async verifyOtp(c: Context) {
    let body: any;
    try {
      body = await c.req.json();
    } catch {
      return fail(c, 400, 'INVALID_JSON', 'Request body must be JSON.');
    }
    if (!PublicSiteService.isEmail(body?.email)) {
      return fail(c, 400, 'EMAIL_INVALID', 'A valid email address is required.');
    }
    const code = typeof body?.otp === 'string' ? body.otp.trim() : '';
    if (!/^\d{6}$/.test(code)) {
      return fail(c, 400, 'OTP_INVALID_FORMAT', 'Enter the 6-digit code.');
    }

    try {
      const result = await PublicSiteService.verifyOtp(body.email.trim().toLowerCase(), code);
      if (!result.ok) {
        if (result.code === 'TOO_MANY_ATTEMPTS') {
          return fail(c, 429, 'TOO_MANY_ATTEMPTS', 'Too many wrong attempts. Request a new code.');
        }
        return fail(c, 401, 'INVALID_OTP', 'That code is wrong or has expired.');
      }
      return c.json({ success: true, ...result.data });
    } catch (err: any) {
      return fail(c, 500, 'OTP_VERIFY_FAILED', err?.message || 'Could not verify the code.');
    }
  }
}
