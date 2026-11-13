/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Tool & Trigger Catalogue (the only vocabulary a policy may use)
 *
 * The compiler, the validator and the dispatcher all read this file. A policy
 * that names a tool or an event which is not listed here is rejected — that is
 * how "AI ne kuch naya bana diya" can never reach production.
 */

import type { AutonomyLevel, TriggerType } from './ai-staff.types';

export type ToolKind = 'read' | 'write';

export interface ToolMeta {
  name: string;
  module: 'lms' | 'books' | 'crm' | 'desk' | 'system' | 'portal';
  kind: ToolKind;
  description: string;
  /**
   * Highest autonomy this tool may ever run at, regardless of the org ceiling.
   * Money-moving and statutory actions stay below AUTO by design.
   */
  maxAutonomy: AutonomyLevel;
  /** Above this amount the action always needs a human decision. */
  approvalAbovePaise?: number;
  /** Dry-run support: how many entities we can preview. */
  supportsDryRun: boolean;
  /** Talks to a real person (quiet hours apply). Defaults to kind === 'write'. */
  outreach?: boolean;
}

export const TOOL_CATALOG: ToolMeta[] = [
  {
    name: 'lms.send_absence_alert',
    outreach: true,
    module: 'lms',
    kind: 'write',
    description: 'Parent ko aaj ki absence ka alert WhatsApp par bhejo',
    maxAutonomy: 'FULL',
    supportsDryRun: true,
  },
  {
    name: 'lms.send_fee_reminder',
    outreach: true,
    module: 'lms',
    kind: 'write',
    description: 'Bakaya fees ka reminder WhatsApp par bhejo',
    maxAutonomy: 'FULL',
    approvalAbovePaise: 2_500_000, // ₹25,000
    supportsDryRun: true,
  },
  {
    name: 'lms.propose_parent_call',
    outreach: true,
    module: 'lms',
    kind: 'write',
    description: 'Parent ko phone call ka proposal banao (call kabhi auto nahi)',
    maxAutonomy: 'APPROVE',
    supportsDryRun: true,
  },
  {
    name: 'lms.send_weekly_digest',
    outreach: true,
    module: 'lms',
    kind: 'write',
    description: 'Owner ko hafte ki school report bhejo (WhatsApp + email PDF)',
    maxAutonomy: 'FULL',
    supportsDryRun: false,
  },
  {
    name: 'books.send_invoice_reminder',
    outreach: true,
    module: 'books',
    kind: 'write',
    description: 'Overdue invoice ka reminder WhatsApp par bhejo',
    maxAutonomy: 'FULL',
    approvalAbovePaise: 2_500_000,
    supportsDryRun: true,
  },
  {
    name: 'crm.nudge_deal_followup',
    outreach: true,
    module: 'crm',
    kind: 'write',
    description: 'Deal ke owner ko follow-up nudge bhejo',
    maxAutonomy: 'FULL',
    supportsDryRun: true,
  },
  {
    name: 'desk.triage_ticket',
    outreach: false,
    module: 'desk',
    kind: 'write',
    description: 'Ticket ko priority/SLA ke hisaab se triage karo aur assign karo',
    maxAutonomy: 'AUTO',
    supportsDryRun: true,
  },
  {
    name: 'lms.list_absentees',
    module: 'lms',
    kind: 'read',
    description: 'Aaj ke absent scholars ki list',
    maxAutonomy: 'FULL',
    supportsDryRun: true,
  },
  {
    name: 'books.list_overdue_invoices',
    module: 'books',
    kind: 'read',
    description: 'Overdue invoices ki list with outstanding amount',
    maxAutonomy: 'FULL',
    supportsDryRun: true,
  },
  // --- Client Portal (Rule 16 §5) ---
  {
    name: 'portal.list_connections',
    module: 'portal',
    kind: 'read',
    description: 'Client org ke active third-party connection status ki list',
    maxAutonomy: 'FULL',
    supportsDryRun: true,
  },
  {
    name: 'portal.list_projects',
    module: 'portal',
    kind: 'read',
    description: 'Client org ke registered web/app projects ki list',
    maxAutonomy: 'FULL',
    supportsDryRun: true,
  },
  {
    name: 'portal.list_runs',
    module: 'portal',
    kind: 'read',
    description: 'Client projects ke execution runs (deploy/migrate/backup) ki list',
    maxAutonomy: 'FULL',
    supportsDryRun: true,
  },
  {
    name: 'portal.trigger_deploy',
    module: 'portal',
    kind: 'write',
    description: 'Client project ka deployment initiate karo (Cloudflare Pages / VPS)',
    maxAutonomy: 'APPROVE',
    supportsDryRun: true,
  },
  {
    name: 'portal.trigger_migrate',
    module: 'portal',
    kind: 'write',
    description: 'Client project ke tenant schema migrations verify aur execute karo',
    maxAutonomy: 'APPROVE',
    supportsDryRun: true,
  },
  {
    name: 'portal.trigger_backup',
    module: 'portal',
    kind: 'write',
    description: 'Client project ka encrypted snapshot backup generate karo',
    maxAutonomy: 'APPROVE',
    supportsDryRun: true,
  },
  {
    name: 'portal.rotate_connection',
    module: 'portal',
    kind: 'write',
    description: 'Client credential rotation request submit karo (Rule 16 §3.6)',
    maxAutonomy: 'APPROVE',
    supportsDryRun: true,
  },
  {
    name: 'portal.list_github_repos',
    module: 'portal',
    kind: 'read',
    description: 'Client ke GitHub App authorized repositories aur branch status fetch karo',
    maxAutonomy: 'FULL',
    supportsDryRun: false,
  },
];

export interface EventMeta {
  type: string;
  module: ToolMeta['module'];
  description: string;
}

/** Internal event catalogue — producers must use these exact names. */
export const EVENT_CATALOG: EventMeta[] = [
  { type: 'attendance.marked', module: 'lms', description: 'Batch ki attendance register ho gayi' },
  { type: 'payment.received', module: 'books', description: 'Invoice ke against paisa aaya' },
  { type: 'scholar.created', module: 'lms', description: 'Naya scholar register me juda' },
  { type: 'invoice.overdue', module: 'books', description: 'Invoice due date cross kar gaya' },
  { type: 'ticket.created', module: 'desk', description: 'Naya support ticket bana' },
  { type: 'policy.run', module: 'system', description: 'Koi policy chal chuki hai (internal)' },
  { type: 'portal.deploy.completed', module: 'portal', description: 'Client project deployment complete' },
  { type: 'portal.deploy.failed', module: 'portal', description: 'Client project deployment failed' },
  { type: 'portal.backup.completed', module: 'portal', description: 'Client project encrypted backup complete' },
];

export const THRESHOLD_FIELDS = ['outstanding_amount', 'consecutive_absent_days'] as const;

export const findTool = (name: string): ToolMeta | undefined =>
  TOOL_CATALOG.find((tool) => tool.name === name);

export const isKnownEvent = (type: string): boolean =>
  EVENT_CATALOG.some((event) => event.type === type);

export const toolsForModule = (module: ToolMeta['module']): ToolMeta[] =>
  TOOL_CATALOG.filter((tool) => tool.module === module);

export const triggerTypeIsKnown = (type: string): type is TriggerType =>
  type === 'schedule' || type === 'event' || type === 'threshold';
