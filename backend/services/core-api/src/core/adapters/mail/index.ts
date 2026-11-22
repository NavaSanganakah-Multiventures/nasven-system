/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Mail adapter contract (Rule 18 §2)
 *
 * The interface is deliberately tiny — `send({ to, subject, html })` — because
 * that is what every mail transport can do. On the VPS it is nodemailer over
 * SMTP; on Cloudflare Workers it is the Zoho Mail HTTPS API. Callers never know
 * which one ran.
 */

import { env } from '../../config/env';
import { NodeMailAdapter } from './mail.node';
import { WorkersMailAdapter } from './mail.workers';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  /** When set, the VPS adapter prefers that organisation's own SMTP settings. */
  orgId?: string;
}

export interface MailResult {
  success: boolean;
  messageId?: string;
  simulated?: boolean;
}

export interface MailAdapter {
  send(message: MailMessage): Promise<MailResult>;
}

let adapter: MailAdapter | null = null;

/** The single place the mail transport is chosen (Rule 18 §5.3). */
export function getMailAdapter(): MailAdapter {
  if (!adapter) {
    adapter = env.RUNTIME === 'workers' ? new WorkersMailAdapter() : new NodeMailAdapter();
  }
  return adapter;
}

/** Test seam. */
export function setMailAdapter(next: MailAdapter | null): void {
  adapter = next;
}
