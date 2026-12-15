/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Email verification endpoints for self-registered accounts.
 */

import { Context } from 'hono';
import { EmailVerificationService } from './email-verification.service';
import { emailVerificationFailure } from './auth.errors';

export class EmailVerificationController {
  public static async verify(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const otp = typeof body?.otp === 'string' ? body.otp.trim() : '';
    if (!email || !otp) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'email and otp are required' } },
        400
      );
    }
    try {
      const result = await EmailVerificationService.verify(email, otp);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      const failure = emailVerificationFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }

  public static async resend(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    if (!email) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'email is required' } },
        400
      );
    }
    try {
      const result = await EmailVerificationService.resend(email);
      return c.json({
        success: true,
        data: {
          ...result,
          message: 'If this address needs verification, a new code has been dispatched.',
        },
      });
    } catch (err: any) {
      const failure = emailVerificationFailure(err);
      return c.json({ success: false, error: failure.error }, failure.status);
    }
  }
}
