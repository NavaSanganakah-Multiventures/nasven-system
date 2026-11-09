/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — pure execution rules (no database, fully testable)
 *
 * Kept apart from `policy.executor.ts` so the decision logic can be read,
 * reviewed and tested on its own (Rule 12 headroom, Rule 14 §5).
 */

import { minutesInTimezone } from '../../core/time/org-clock';
import { findTool } from './policy.catalog';
import type { AgentPolicy } from './ai-staff.types';

export type ActionStatusOut = 'SUGGESTED' | 'PENDING_APPROVAL' | 'READY';

/**
 * HH:MM window that may wrap around midnight (21:00 → 09:00), evaluated on the
 * organization's clock (default Asia/Kolkata), not the server's UTC.
 */
export const isWithinQuietHours = (
  now: Date,
  start: string,
  end: string,
  timezone?: string | null
): boolean => {
  const toMinutes = (hhmm: string): number => {
    const [h, m] = String(hhmm || '').split(':').map(Number);
    if (!Number.isFinite(h)) return 0;
    return h * 60 + (Number.isFinite(m) ? m : 0);
  };
  const minutes = minutesInTimezone(now, timezone);
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === to) return false;
  return from < to ? minutes >= from && minutes < to : minutes >= from || minutes < to;
};

/**
 * Autonomy mapping. Big amounts and approval-pinned tools always need a human,
 * even when the organization runs at AUTO or FULL.
 */
export const resolveExecution = (
  policy: AgentPolicy,
  totalAmountPaise: number
): { actionStatus: ActionStatusOut; needsApproval: boolean; reason?: string } => {
  const tool = findTool(policy.action.tool);
  if (!tool) {
    return { actionStatus: 'PENDING_APPROVAL', needsApproval: true, reason: 'tool not in catalogue' };
  }
  if (policy.autonomy === 'SUGGEST') {
    return { actionStatus: 'SUGGESTED', needsApproval: false, reason: 'suggest-only policy' };
  }
  if (tool.approvalAbovePaise && totalAmountPaise > tool.approvalAbovePaise) {
    return { actionStatus: 'PENDING_APPROVAL', needsApproval: true, reason: 'amount above approval threshold' };
  }
  if (tool.maxAutonomy === 'APPROVE' || tool.maxAutonomy === 'SUGGEST') {
    return { actionStatus: 'PENDING_APPROVAL', needsApproval: true, reason: 'tool requires a human' };
  }
  if (policy.autonomy === 'APPROVE') {
    return { actionStatus: 'PENDING_APPROVAL', needsApproval: true, reason: 'approval autonomy' };
  }
  return { actionStatus: 'READY', needsApproval: false };
};

/**
 * Only tools that talk to a real person wait for quiet hours. The catalogue says
 * so explicitly (`outreach`), instead of inferring it from `kind === 'write'`.
 */
export const isOutreachPolicy = (policy: AgentPolicy): boolean => {
  const tool = findTool(policy.action.tool);
  if (!tool) return false;
  return tool.outreach ?? tool.kind === 'write';
};
