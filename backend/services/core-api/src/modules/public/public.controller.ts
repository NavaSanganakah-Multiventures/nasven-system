/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public Site Controller — unauthenticated routes called by www.nasven.com
 *
 * Every error is returned in the shape the frontend already parses:
 *   { success: false, error: { code, message } }
 * and the frontend reads `error.message` first, falling back to `error`.
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { CryptoEngine } from '../../core/security/crypto';
import { PublicSiteService } from './public.service';

const MAX_BODY_BYTES = 64 * 1024;

function fail(c: Context, status: ContentfulStatusCode, code: string, message: string) {
  return c.json({ success: false, error: { code, message } }, status);
}

/**
 * Raw IP is never stored — only a hash, so an enquiry can be rate-checked
 * without keeping personal data.
 *
 * These headers are client-controllable on a directly reachable API, so the
 * hash is best-effort and is NOT a security boundary. The real limits are the
 * per-email resend throttle and the OTP attempt cap.
 */
function clientIpHash(c: Context): string | null {
  const forwarded = (c.req.header('x-forwarded-for') || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  // x-real-ip is overwritten by our own Caddy; the last x-forwarded-for entry
  // is the one appended by the proxy closest to us.
  const ip = c.req.header('x-real-ip') || forwarded[forwarded.length - 1] || '';
  return ip ? CryptoEngine.sha256(ip) : null;
}

function tooLarge(c: Context): boolean {
  const declared = Number(c.req.header('content-length') || 0);
  return Number.isFinite(declared) && declared > MAX_BODY_BYTES;
}

export class PublicSiteController {
  public static async submitInquiry(c: Context) {
    if (tooLarge(c)) {
      return fail(c, 413, 'BODY_TOO_LARGE', 'That message is too large. Please shorten it.');
    }
    let body: any;
    try {
      body = await c.req.json<Record<string, any>>();
    } catch {
      return fail(c, 400, 'INVALID_JSON', 'Request body must be JSON.');
    }

    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) return fail(c, 400, 'NAME_REQUIRED', 'Your name is required.');
    if (name.length > 100) return fail(c, 400, 'NAME_TOO_LONG', 'Please keep your name under 100 characters.');
    if (!PublicSiteService.isEmail(body?.email)) {
      return fail(c, 400, 'EMAIL_INVALID', 'A valid email address is required.');
    }
    if (typeof body.email === 'string' && body.email.length > 254) {
      return fail(c, 400, 'EMAIL_TOO_LONG', 'That email address is too long.');
    }
    if (typeof body.subject === 'string' && body.subject.length > 200) {
      return fail(c, 400, 'SUBJECT_TOO_LONG', 'Please keep the subject under 200 characters.');
    }
    if (typeof body.message === 'string' && body.message.length > 5000) {
      return fail(c, 400, 'MESSAGE_TOO_LONG', 'Please keep the message under 5000 characters.');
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
      console.error('[PUBLIC-INQUIRY] insert failed:', err?.message);
      return fail(c, 500, 'INQUIRY_FAILED', 'Could not save the enquiry. Please try again or email us directly.');
    }
  }

  public static async sendOtp(c: Context) {
    let body: any;
    try {
      body = await c.req.json<Record<string, any>>();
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
      console.error('[PUBLIC-OTP] send failed:', err?.message);
      return fail(c, 500, 'OTP_SEND_FAILED', 'Could not send the code right now. Please try again.');
    }
  }

  public static async verifyOtp(c: Context) {
    let body: any;
    try {
      body = await c.req.json<Record<string, any>>();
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
      console.error('[PUBLIC-OTP] verify failed:', err?.message);
      return fail(c, 500, 'OTP_VERIFY_FAILED', 'Could not verify the code right now. Please try again.');
    }
  }
}
