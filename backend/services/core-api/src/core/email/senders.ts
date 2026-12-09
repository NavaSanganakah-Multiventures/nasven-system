/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Per-application mail senders
 *
 * One credential sends everything: ZeptoMail authenticates with
 * `emailapikey` plus a single Send Mail Token, and the From address is chosen
 * per message. A From address does not need a mailbox — it only needs to sit on
 * a domain verified in ZeptoMail. So the login stays one, and the identity
 * changes per application, which is what the Director asked for.
 *
 * To change an address, change it here and nowhere else.
 */

export type MailApp =
  | 'system'
  | 'astrology'
  | 'books'
  | 'crm'
  | 'desk'
  | 'lms'
  | 'marketplace'
  | 'portal'
  | 'yagya-ashram';

export interface MailSender {
  name: string;
  email: string;
  /**
   * Per-application Reply-To. Defaults to the From address so replies always
   * land somewhere predictable; override here per app (Rule: change it here
   * and nowhere else).
   */
  replyTo?: string;
}

/**
 * Every domain used below must be verified in ZeptoMail (Mail Agent → Domains)
 * with SPF, DKIM and DMARC in place, or the mail is rejected or lands in spam.
 */
export const SENDERS: Record<MailApp, MailSender> = {
  system: { name: 'NAVASANGANAKAH', email: 'info@navasanganakah.com' },
  astrology: { name: 'NASVEN Jyotish', email: 'jyotish@nasven.com' },
  books: { name: 'NASVEN Books', email: 'books@nasven.com' },
  crm: { name: 'NASVEN CRM', email: 'crm@nasven.com' },
  desk: { name: 'NASVEN Support', email: 'support@nasven.com' },
  lms: { name: 'NASVEN LMS', email: 'lms@nasven.com' },
  marketplace: { name: 'NASVEN Marketplace', email: 'marketplace@nasven.com' },
  portal: { name: 'NASVEN Portal', email: 'portal@nasven.com' },
  'yagya-ashram': { name: 'Yagya Ashram', email: 'seva@yagyaashram.com' },
};

/** Falls back to the system sender for an unknown or missing app. */
export function senderFor(app?: MailApp | string): MailSender {
  if (app && app in SENDERS) return SENDERS[app as MailApp];
  return SENDERS.system;
}
