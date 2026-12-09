/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public Site Service — contact enquiries and OTP sign-in
 *
 * Serves the three routes the public website actually calls. Before this,
 * those routes existed only in a Cloudflare worker production never ran, so
 * the contact form and the OTP sign-in failed silently on the live site.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { MailerService } from '../../core/email/mailer.service';

const OTP_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_SECONDS = 60;
const SESSION_TTL_DAYS = 7;

export interface InquiryInput {
  name: string;
  email: string;
  organization?: string;
  subject?: string;
  message?: string;
  source?: string;
  ipHash?: string;
  userAgent?: string;
}

export interface ServiceResult<T = unknown> {
  ok: boolean;
  code?: 'RATE_LIMITED' | 'MAIL_UNAVAILABLE' | 'INVALID_OTP' | 'TOO_MANY_ATTEMPTS';
  data?: T;
}

export class PublicSiteService {
  /**
   * Accepts only a real string, trims it and caps the length.
   * Without this a number/object in the JSON payload reached .trim() and threw
   * a TypeError, which surfaced as a 500 instead of a 400.
   */
  private static clean(value: unknown, max: number): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (trimmed === '') return null;
    return trimmed.slice(0, max);
  }

  public static isEmail(value: unknown): value is string {
    return typeof value === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(value.trim());
  }

  public static async createInquiry(input: InquiryInput): Promise<{ id: string; createdAt: string }> {
    const res = await db.query(
      `INSERT INTO public_inquiries
         (name, email, organization, subject, message, source, ip_hash, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, created_at`,
      [
        PublicSiteService.clean(input.name, 100),
        (PublicSiteService.clean(input.email, 254) || '').toLowerCase(),
        PublicSiteService.clean(input.organization, 150),
        PublicSiteService.clean(input.subject, 200),
        PublicSiteService.clean(input.message, 5000),
        PublicSiteService.clean(input.source, 40) || 'nasven-site',
        PublicSiteService.clean(input.ipHash, 64),
        PublicSiteService.clean(input.userAgent, 400),
      ]
    );
    return { id: res.rows[0].id, createdAt: res.rows[0].created_at };
  }

  public static async sendOtp(email: string, purpose = 'sso'): Promise<ServiceResult<{ expiresInSeconds: number }>> {
    const throttled = await db.query(
      `SELECT 1 FROM public_otp_codes
        WHERE email = $1 AND created_at > NOW() - ($2 || ' seconds')::interval
        LIMIT 1`,
      [email, String(OTP_RESEND_SECONDS)]
    );
    if (throttled.rows.length > 0) return { ok: false, code: 'RATE_LIMITED' };

    const code = CryptoEngine.generateOtp();
    const inserted = await db.query(
      `INSERT INTO public_otp_codes (email, code_hash, purpose, expires_at)
       VALUES ($1, $2, $3, NOW() + ($4 || ' minutes')::interval)
       RETURNING id`,
      [email, CryptoEngine.sha256(code), purpose, String(OTP_TTL_MINUTES)]
    );

    try {
      await MailerService.sendOtpEmail(email, code, purpose);
    } catch {
      // Never leave a code behind that nobody received.
      await db.query('DELETE FROM public_otp_codes WHERE id = $1', [inserted.rows[0].id]);
      return { ok: false, code: 'MAIL_UNAVAILABLE' };
    }

    return { ok: true, data: { expiresInSeconds: OTP_TTL_MINUTES * 60 } };
  }

  public static async verifyOtp(
    email: string,
    code: string
  ): Promise<ServiceResult<{ token: string; expiresAt: string; user: { email: string } }>> {
    const res = await db.query(
      `SELECT id FROM public_otp_codes
        WHERE email = $1 AND consumed_at IS NULL AND expires_at > NOW()
        ORDER BY created_at DESC LIMIT 1`,
      [email]
    );
    if (res.rows.length === 0) return { ok: false, code: 'INVALID_OTP' };

    // Claim one attempt atomically. A read-then-write let concurrent guesses
    // slip past the cap, because every request read the same old count.
    const claimed = await db.query(
      `UPDATE public_otp_codes SET attempts = attempts + 1
        WHERE id = $1 AND consumed_at IS NULL AND attempts < $2
        RETURNING code_hash`,
      [res.rows[0].id, OTP_MAX_ATTEMPTS]
    );
    if (claimed.rows.length === 0) return { ok: false, code: 'TOO_MANY_ATTEMPTS' };

    if (CryptoEngine.sha256(code) !== claimed.rows[0].code_hash) {
      return { ok: false, code: 'INVALID_OTP' };
    }

    const consumed = await db.query(
      'UPDATE public_otp_codes SET consumed_at = NOW() WHERE id = $1 AND consumed_at IS NULL RETURNING id',
      [res.rows[0].id]
    );
    if (consumed.rows.length === 0) {
      return { ok: false, code: 'INVALID_OTP' };
    }

    const token = CryptoEngine.generateSecureToken(32);
    const session = await db.query(
      `INSERT INTO public_sessions (email, token_hash, expires_at)
       VALUES ($1, $2, NOW() + ($3 || ' days')::interval)
       RETURNING expires_at`,
      [email, CryptoEngine.sha256(token), String(SESSION_TTL_DAYS)]
    );

    return {
      ok: true,
      data: { token, expiresAt: session.rows[0].expires_at, user: { email } },
    };
  }
}
