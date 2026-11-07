/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Dual-Zone Mailer Service
 * System Master Mailer (.env) + Tenant Custom SMTP (DB Encrypted)
 * Sub-250 Lines Modular Architecture
 */

import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';
import { db } from '../db/pool';
import { CryptoEngine } from '../security/crypto';

export interface SendMailOptions {
  orgId?: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
}

export class MailerService {
  private static masterTransporter: Transporter | null = null;

  private static getMasterTransporter(): Transporter {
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

  public static async resolveTransporter(orgId?: string): Promise<{ transporter: Transporter; from: string }> {
    try {
      const q = orgId
        ? 'SELECT * FROM organization_smtp_settings WHERE org_id = $1 AND is_active = TRUE LIMIT 1'
        : `SELECT * FROM organization_smtp_settings WHERE is_active = TRUE ORDER BY (org_id = '00000000-0000-0000-0000-000000000001') DESC, created_at ASC LIMIT 1`;
      const params = orgId ? [orgId] : [];
      const res = await db.query(q, params);
      if (res.rows.length > 0) {
        const s = res.rows[0];
        const pass = CryptoEngine.decryptAes256Gcm(s.auth_password_enc);
        const authUser = (s.host && s.host.includes('zeptomail') && s.auth_user !== 'emailapikey')
          ? 'emailapikey'
          : s.auth_user;
        const t = nodemailer.createTransport({
          host: s.host,
          port: Number(s.port),
          secure: Boolean(s.secure),
          auth: { user: authUser, pass },
        });
        const from = s.from_name ? `"${s.from_name}" <${s.from_email}>` : s.from_email;
        return { transporter: t, from };
      }
    } catch (err: any) {
      console.warn(`[MAILER] Custom SMTP lookup failed for org ${orgId || 'system'}: ${err.message}. Falling back to System Master Mailer.`);
    }

    // Default System Master Mailer
    const from = `"${env.SMTP_FROM_NAME}" <${env.SMTP_FROM_EMAIL}>`;
    return { transporter: this.getMasterTransporter(), from };
  }

  public static async sendMail(opts: SendMailOptions): Promise<{ success: boolean; messageId?: string; simulated?: boolean }> {
    // Development Console Simulation Fallback if credentials not set
    if (!env.SMTP_USER && !env.SMTP_PASS && env.NODE_ENV !== 'production' && !opts.orgId) {
      console.log(`\n--- [SIMULATED EMAIL DISPATCH] ---`);
      console.log(`To: ${opts.to}`);
      console.log(`Subject: ${opts.subject}`);
      console.log(`Body Snippet: ${opts.text || opts.html.replace(/<[^>]*>?/gm, '').slice(0, 150)}...`);
      console.log(`----------------------------------\n`);
      return { success: true, messageId: `sim_${Date.now()}`, simulated: true };
    }

    try {
      const { transporter, from } = await this.resolveTransporter(opts.orgId);
      const info = await transporter.sendMail({
        from: opts.fromEmail ? `"${opts.fromName || 'NASVEN'}" <${opts.fromEmail}>` : from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
        replyTo: opts.replyTo,
      });
      return { success: true, messageId: info.messageId };
    } catch (err: any) {
      console.error(`[MAILER-ERROR] Failed to send email to ${opts.to}:`, err.message);
      // In dev, avoid blocking workflows if external mail server is unreachable
      if (env.NODE_ENV !== 'production') {
        return { success: true, messageId: `err_sim_${Date.now()}`, simulated: true };
      }
      throw err;
    }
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

