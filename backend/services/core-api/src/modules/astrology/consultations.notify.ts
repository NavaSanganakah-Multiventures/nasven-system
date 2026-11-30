/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultations — CRM Mesh Sync & Mailer Notifications
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { MailerService } from '../../core/email/mailer.service';
import type { AppointmentRow, CreateAppointmentInput } from './consultations.types';

function splitName(fullName: string): { firstName: string; lastName: string | null } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = (parts[0] || 'Client').slice(0, 100);
  const lastName = parts.length > 1 ? parts.slice(1).join(' ').slice(0, 100) : null;
  return { firstName, lastName };
}

/**
 * Rule 09 Zero-Copy Mesh: links every consultancy appointment to `crm_contacts`
 * under the same `org_id` so leads appear automatically in NASVEN CRM.
 */
export async function syncAppointmentToCrm(
  orgId: string,
  token: string,
  input: CreateAppointmentInput
): Promise<string | null> {
  try {
    const cleanPhone = input.phone.trim().slice(0, 30);
    const cleanEmail = input.email ? input.email.trim().toLowerCase().slice(0, 255) : null;

    const existing = await db.query<{ id: string }>(
      `SELECT id FROM crm_contacts
        WHERE org_id = $1 AND (phone = $2 OR ($3::text IS NOT NULL AND LOWER(email) = $3))
        ORDER BY created_at ASC
        LIMIT 1`,
      [orgId, cleanPhone, cleanEmail]
    );

    if (existing.rows[0]?.id) {
      return String(existing.rows[0].id);
    }

    const { firstName, lastName } = splitName(input.clientName);
    const customFields = {
      appointment_token: token,
      topic: input.topic,
      preferred_date: input.preferredDate,
      preferred_slot: input.preferredSlot,
      consultation_mode: input.consultationMode,
    };

    const inserted = await db.query<{ id: string }>(
      `INSERT INTO crm_contacts
         (org_id, first_name, last_name, email, phone, lead_status, lead_source, user_id, custom_fields)
       VALUES ($1, $2, $3, $4, $5, 'NEW', 'ASTROLOGY_CONSULTATION', $6, $7::jsonb)
       RETURNING id`,
      [
        orgId,
        firstName,
        lastName,
        cleanEmail,
        cleanPhone,
        input.userId || null,
        JSON.stringify(customFields),
      ]
    );
    return inserted.rows[0]?.id ? String(inserted.rows[0].id) : null;
  } catch {
    return null;
  }
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export async function notifyAppointmentCreated(
  appt: AppointmentRow,
  serviceTitle: string
): Promise<void> {
  const feeLabel = appt.fee_paise > 0 ? `₹${(Number(appt.fee_paise) / 100).toLocaleString('en-IN')}` : 'निःशुल्क (प्रारंभिक अनुरोध)';
  const safeToken = escapeHtml(appt.token);
  const safeName = escapeHtml(appt.client_name);
  const summaryHtml = `
    <p><strong>टोकन संख्या:</strong> ${safeToken}</p>
    <p><strong>परामर्श श्रेणी:</strong> ${escapeHtml(serviceTitle)}</p>
    <p><strong>नाम:</strong> ${safeName} (${escapeHtml(appt.phone)})</p>
    <p><strong>तिथि एवं समय:</strong> ${escapeHtml(appt.preferred_date)} • ${escapeHtml(appt.preferred_slot)} IST</p>
    <p><strong>माध्यम:</strong> ${escapeHtml(appt.consultation_mode)}</p>
    <p><strong>शुल्क स्थिति:</strong> ${escapeHtml(feeLabel)} (${escapeHtml(appt.payment_status)})</p>
  `;

  if (appt.email) {
    await MailerService.sendMail({
      app: 'astrology',
      to: appt.email,
      subject: `NASVEN Jyotish परामर्श अनुरोध दर्ज — ${appt.token}`,
      html: `<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:20px;border:1px solid #e2e8f0;border-radius:10px;">
        <h2 style="color:#b45309;">नमस्ते ${safeName} जी,</h2>
        <p>आपका वैदिक ज्योतिष परामर्श अनुरोध सफलतापूर्वक दर्ज हो गया है।</p>
        ${summaryHtml}
        <p style="font-size:12px;color:#64748b;">यह परामर्श शास्त्रीय वैदिक परंपरा और खगोलीय गणना शोध पर आधारित है।</p>
      </div>`,
    }).catch(() => undefined);
  }

  await MailerService.sendMail({
    app: 'astrology',
    to: env.SMTP_FROM_EMAIL,
    subject: `[New Consultation] ${appt.token} — ${appt.client_name} (${appt.preferred_date})`,
    html: `<div style="font-family:sans-serif;max-width:560px;padding:16px;">
      <h3>New Astrology Consultancy Request</h3>
      ${summaryHtml}
      <p><strong>विषय:</strong> ${escapeHtml(appt.topic)}</p>
      <p><strong>जन्म विवरण:</strong> ${escapeHtml(appt.birth_date || '-')} ${escapeHtml(appt.birth_time || '')} (${escapeHtml(appt.birth_place || '-')})</p>
    </div>`,
  }).catch(() => undefined);
}

export async function notifyAppointmentConfirmed(appt: AppointmentRow): Promise<void> {
  if (!appt.email) return;
  const link = safeHttpUrl(appt.meeting_link);
  const linkHtml = link
    ? `<p><strong>मीटिंग/सत्र लिंक:</strong> <a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>`
    : appt.meeting_link
      ? `<p><strong>मीटिंग/सत्र विवरण:</strong> ${escapeHtml(appt.meeting_link)}</p>`
      : '';
  await MailerService.sendMail({
    app: 'astrology',
    to: appt.email,
    subject: `NASVEN परामर्श अपॉइंटमेंट स्थिति अपडेट — ${appt.token}`,
    html: `<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:20px;border:1px solid #e2e8f0;border-radius:10px;">
      <h2 style="color:#15803d;">अपॉइंटमेंट अपडेट: ${escapeHtml(appt.status)}</h2>
      <p>टोकन <strong>${escapeHtml(appt.token)}</strong> के लिए निर्धारित समय: <strong>${escapeHtml(appt.preferred_date)} • ${escapeHtml(appt.preferred_slot)} IST</strong></p>
      ${linkHtml}
      ${appt.admin_notes ? `<p><strong>आचार्य/टीम नोट:</strong> ${escapeHtml(appt.admin_notes)}</p>` : ''}
    </div>`,
  }).catch(() => undefined);
}
