/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — pack definitions
 *
 * A "pack" is one policy tool plus the recipients it targets and the template it
 * renders. The dispatcher knows nothing about attendance or invoices; it looks
 * the pack up by tool name. Adding a third pack (fee ladder stage, ticket
 * follow-up) means adding one entry here.
 */

import { absenceRecipients, feeRecipients, PackRecipient } from './messaging.recipients';

/**
 * Consent purpose a pack is allowed to message under. Deliberately a closed
 * union: a new pack that needs a new purpose must add it here AND in
 * `messaging_consents`/`messaging.templates.ts`, so the DPDP trail cannot be
 * widened by accident.
 */
export type PackPurpose = 'ABSENCE_ALERT' | 'FEE_REMINDER';

export interface PackContext {
  /** Today's date as the organisation sees it. */
  date: string;
  school: string;
}

export interface PackDefinition {
  tool: string;
  templateKey: string;
  purpose: PackPurpose;
  recipients: (orgId: string, limit: number) => Promise<PackRecipient[]>;
  vars: (recipient: PackRecipient, ctx: PackContext) => Record<string, string | number>;
}

/** Indian digit grouping, so ₹462000 reads as 4,62,000 in the message. */
export const formatRupees = (amount: number): string => {
  const value = Number(amount);
  // A credit note or a bad row must never turn into "pay -1,000".
  if (!Number.isFinite(value) || value <= 0) return '0';
  return value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

export const PACKS: Record<string, PackDefinition> = {
  'lms.send_absence_alert': {
    tool: 'lms.send_absence_alert',
    templateKey: 'absence_alert',
    purpose: 'ABSENCE_ALERT',
    recipients: absenceRecipients,
    vars: (recipient, ctx) => ({
      parent: recipient.parent,
      student: recipient.name,
      date: ctx.date,
      school: ctx.school,
    }),
  },
  'books.send_invoice_reminder': {
    tool: 'books.send_invoice_reminder',
    templateKey: 'fee_reminder',
    purpose: 'FEE_REMINDER',
    recipients: feeRecipients,
    vars: (recipient, ctx) => ({
      parent: recipient.parent,
      student: recipient.name,
      amount: formatRupees(recipient.amountRupees || 0),
      school: ctx.school,
    }),
  },
};

export const findPack = (tool: string): PackDefinition | undefined => PACKS[tool];

export const isDispatchableTool = (tool: string): boolean => !!PACKS[tool];

export const dispatchableTools = (): string[] => Object.keys(PACKS);
