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
        input.name.trim(),
        input.email.trim().toLowerCase(),
        input.organization?.trim() || null,
        input.subject?.trim() || null,
        input.message?.trim() || null,
        input.source?.trim() || 'nasven-site',
        input.ipHash || null,
        input.userAgent?.slice(0, 400) || null,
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
      `SELECT id, code_hash, attempts FROM public_otp_codes
        WHERE email = $1 AND consumed_at IS NULL AND expires_at > NOW()
        ORDER BY created_at DESC LIMIT 1`,
      [email]
    );
    if (res.rows.length === 0) return { ok: false, code: 'INVALID_OTP' };

    const row = res.rows[0];
    if (row.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, code: 'TOO_MANY_ATTEMPTS' };

    if (CryptoEngine.sha256(code) !== row.code_hash) {
      await db.query('UPDATE public_otp_codes SET attempts = attempts + 1 WHERE id = $1', [row.id]);
      return { ok: false, code: 'INVALID_OTP' };
    }

    await db.query('UPDATE public_otp_codes SET consumed_at = NOW() WHERE id = $1', [row.id]);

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
