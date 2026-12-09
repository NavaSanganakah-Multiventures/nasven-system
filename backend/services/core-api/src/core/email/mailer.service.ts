/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Dual-Zone Mailer Service
 * System Master Mailer (.env) + Tenant Custom SMTP (DB Encrypted)
 * Sub-250 Lines Modular Architecture
 *
 * Rule 18: this file no longer knows how mail leaves the building. The
 * transport lives in core/adapters/mail/ — SMTP on the VPS, Zoho Mail's
 * HTTPS API on Cloudflare Workers. Callers keep using
 * `MailerService.sendMail(...)` exactly as before.
 */

import { getMailAdapter } from '../adapters/mail';
import type { MailMessage, MailResult } from '../adapters/mail';
import { senderFor } from './senders';
import type { MailApp } from './senders';

export type SendMailOptions = MailMessage;

export class MailerService {
  /**
   * Sends one email through whichever transport this runtime provides.
   * Development simulation and the non-production error fallback now live in
   * the node adapter, so behaviour on the VPS is unchanged.
   */
  public static async sendMail(
    opts: SendMailOptions & { app?: MailApp }
  ): Promise<MailResult> {
    // One login credential, a different From identity per application.
    // An explicit fromEmail always wins; otherwise the app decides.
    // Reply-To precedence: the message itself, then the per-app default,
    // then the From address — replies never get lost.
    const sender = opts.fromEmail
      ? { name: opts.fromName || senderFor(opts.app).name, email: opts.fromEmail }
      : senderFor(opts.app);

    return getMailAdapter().send({
      ...opts,
      fromName: sender.name,
      fromEmail: sender.email,
      replyTo: opts.replyTo || senderFor(opts.app).replyTo || sender.email,
    });
  }

  public static async sendOtpEmail(to: string, otp: string, purpose: string): Promise<any> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #1e3a8a; text-align: center;">NAVASANGANAKAH (NASVEN)</h2>
        <p>Your one-time verification code for <strong>${purpose}</strong> is:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 32px; letter-spacing: 6px; font-weight: bold; background: #f1f5f9; padding: 10px 24px; border-radius: 6px; color: #0f172a;">${otp}</span>
        </div>
        <p style="color: #64748b; font-size: 13px;">This code is valid for 15 minutes. If you did not request this code, please ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 11px; color: #94a3b8; text-align: center;">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | CIN: U62011MP2026OPC087708</p>
      </div>`;
    return this.sendMail({ to, subject: `Your NASVEN Verification Code: ${otp}`, html });
  }

  public static async sendPasswordResetEmail(to: string, otp: string): Promise<any> {
    return this.sendOtpEmail(to, otp, 'Password Reset');
  }

  public static async sendSubscriptionReceiptEmail(to: string, planName: string, amount: string, invoiceNo: string): Promise<any> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #16a34a; text-align: center;">Subscription Confirmed</h2>
        <p>Thank you for subscribing to <strong>${planName}</strong> on the NASVEN Platform.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">Invoice Number:</td><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #e2e8f0;">${invoiceNo}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">Total Amount (incl. 18% GST):</td><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #e2e8f0;">₹${amount}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">Status:</td><td style="padding: 8px; font-weight: bold; color: #16a34a; border-bottom: 1px solid #e2e8f0;">ACTIVE</td></tr>
        </table>
        <p>All entitled features have been unlocked for your organization workspace.</p>
        <p style="font-size: 11px; color: #94a3b8; text-align: center;">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | CIN: U62011MP2026OPC087708</p>
      </div>`;
    return this.sendMail({ to, subject: `Subscription Confirmed: ${planName} (Inv: ${invoiceNo})`, html });
  }

  public static async sendAdmissionConfirmationEmail(to: string, studentName: string, scholarNumber: string, className: string, orgId?: string, orgName?: string): Promise<any> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #1e3a8a;">Admission Confirmation: ${orgName || 'School Registry'}</h2>
        <p>Dear Parent / Student,</p>
        <p>We are pleased to confirm that <strong>${studentName}</strong> has been officially enrolled in the Scholar Register.</p>
        <p><strong>Scholar Number (SR No.):</strong> ${scholarNumber}<br><strong>Admitted Class:</strong> ${className}</p>
        <p>Please keep this Scholar Number safe for all future academic and examination references.</p>
      </div>`;
    return this.sendMail({ orgId, to, subject: `Admission Confirmed - Scholar No: ${scholarNumber}`, html });
  }

  public static async sendSecurityAlertEmail(to: string, title: string, details: { ipAddress?: string; device?: string; time?: string }): Promise<any> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="color: #dc2626; margin-top: 0;">🛡️ NASVEN सुरक्षा अलर्ट: ${title}</h2>
        <p style="color: #334155; font-size: 14px;">आपके खाते में एक नया लॉगिन या गतिविधि दर्ज की गई है:</p>
        <div style="background: #f8fafc; border-left: 4px solid #dc2626; padding: 12px 16px; margin: 16px 0; border-radius: 4px;">
          <p style="margin: 4px 0; font-size: 13px;"><strong>उपकरण (Device):</strong> ${details.device || 'Unknown'}</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>IP पता (IP Address):</strong> ${details.ipAddress || 'Unknown'}</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>समय (Timestamp):</strong> ${details.time || new Date().toISOString()}</p>
        </div>
        <p style="color: #64748b; font-size: 13px;">यदि यह आप नहीं हैं, तो कृपया तुरंत अपने अन्य सत्रों को समाप्त करें और अपना पासवर्ड बदलें।</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 11px; color: #94a3b8; text-align: center;">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | CIN: U62011MP2026OPC087708</p>
      </div>`;
    return this.sendMail({ to, subject: `[सुरक्षा चेतावनी] ${title} - NASVEN`, html });
  }

  public static async sendPasswordChangeConfirmationEmail(to: string, details: { ipAddress?: string; device?: string; time?: string }): Promise<any> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="color: #16a34a; margin-top: 0;">🔒 पासवर्ड परिवर्तन सफल (Password Changed)</h2>
        <p style="color: #334155; font-size: 14px;">आपके NASVEN खाते का पासवर्ड सफलतापूर्वक बदल दिया गया है।</p>
        <div style="background: #f8fafc; border-left: 4px solid #16a34a; padding: 12px 16px; margin: 16px 0; border-radius: 4px;">
          <p style="margin: 4px 0; font-size: 13px;"><strong>उपकरण (Device):</strong> ${details.device || 'Unknown'}</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>IP पता:</strong> ${details.ipAddress || 'Unknown'}</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>समय:</strong> ${details.time || new Date().toISOString()}</p>
        </div>
        <p style="color: #dc2626; font-size: 13px;">यदि आपने यह परिवर्तन नहीं किया है, तो कृपया तुरंत व्यवस्थापक से संपर्क करें।</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 11px; color: #94a3b8; text-align: center;">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | CIN: U62011MP2026OPC087708</p>
      </div>`;
    return this.sendMail({ to, subject: `सुरक्षा सूचना: पासवर्ड बदल दिया गया है - NASVEN`, html });
  }
}

