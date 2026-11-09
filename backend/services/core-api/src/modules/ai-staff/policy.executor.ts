/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Policy executor (the safe middle between "policy" and "send")
 *
 * One execution does, in order:
 *   1. kill switch        -> BLOCKED run, nothing else
 *   2. dry-run            -> how many entities / how much money
 *   3. no-op guard        -> affected === 0 means nothing to do
 *   4. quiet hours        -> outreach tools wait
 *   5. daily action cap   -> BLOCKED run, owner must notice
 *   6. autonomy mapping   -> SUGGESTED / PENDING_APPROVAL / READY
 *   7. ledger + approval  -> agent_actions (+ approval_requests when needed)
 *
 * Slice 1 deliberately does not send anything: READY is the hand-off point for
 * the sender that slice 2 adds. Rule 14 §5/§6 compliant.
 */

import { AutonomyService } from './autonomy.service';
import { PolicyService } from './policy.service';
import { ActionLedger } from './action.ledger';
import { ApprovalService } from './approval.service';
import { dryRunPolicy, type DryRunPreview } from './policy.dryrun';
import { findTool } from './policy.catalog';
import type { AgentPolicy, AutonomyLevel } from './ai-staff.types';

export type TriggerSource = 'SCHEDULE' | 'EVENT' | 'THRESHOLD' | 'MANUAL';
export type ActionStatusOut = 'SUGGESTED' | 'PENDING_APPROVAL' | 'READY';
export type ExecutionOutcome = 'BLOCKED' | 'NOOP' | ActionStatusOut;

export interface ExecutionResult {
  outcome: ExecutionOutcome;
  runId: string | null;
  actionId: string | null;
  approvalId: string | null;
  affected: number;
  totalAmountPaise: number;
  reason?: string;
}

/** HH:MM window that may wrap around midnight (21:00 → 09:00). */
export const isWithinQuietHours = (now: Date, start: string, end: string): boolean => {
  const toMinutes = (hhmm: string): number => {
    const [h, m] = String(hhmm || '').split(':').map(Number);
    if (!Number.isFinite(h)) return 0;
    return h * 60 + (Number.isFinite(m) ? m : 0);
  };
  const minutes = now.getHours() * 60 + now.getMinutes();
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === to) return false;
  return from < to ? minutes >= from && minutes < to : minutes >= from || minutes < to;
};

/**
 * Pure autonomy mapping. Big amounts and approval-pinned tools always need a
 * human, even when the organization runs at AUTO or FULL.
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
  if (policy.autonomy === ('APPROVE' as AutonomyLevel)) {
    return { actionStatus: 'PENDING_APPROVAL', needsApproval: true, reason: 'approval autonomy' };
  }
  return { actionStatus: 'READY', needsApproval: false };
};

const isOutreach = (policy: AgentPolicy): boolean => {
  const tool = findTool(policy.action.tool);
  return !!tool && tool.kind === 'write';
};

const summarize = (preview: DryRunPreview): string => {
  const amount = preview.totalAmountPaise
    ? ` · ₹${(preview.totalAmountPaise / 100).toLocaleString('en-IN')}`
    : '';
  const names = preview.samples.slice(0, 3).map((sample) => sample.label).join(', ');
  return `${preview.affected} entities${amount}${names ? ` · ${names}` : ''}`;
};

export class PolicyExecutor {
  public static async execute(
    orgId: string,
    policy: AgentPolicy,
    policyId: string | null,
    triggerSource: TriggerSource = 'MANUAL'
  ): Promise<ExecutionResult> {
    const settings = await AutonomyService.getSettings(orgId);

    if (settings.kill_switch) {
      const run = await PolicyService.recordRun(orgId, policyId || '', triggerSource, 'BLOCKED', 0, 0, 'kill switch on');
      return { outcome: 'BLOCKED', runId: run?.run_id || null, actionId: null, approvalId: null, affected: 0, totalAmountPaise: 0, reason: 'kill switch on' };
    }

    const preview = await dryRunPolicy(policy, orgId);
    if (!preview.supported) {
      const run = await PolicyService.recordRun(orgId, policyId || '', triggerSource, 'DONE', 0, 0, 'dry-run unavailable');
      return { outcome: 'NOOP', runId: run?.run_id || null, actionId: null, approvalId: null, affected: 0, totalAmountPaise: 0, reason: 'dry-run unavailable' };
    }
    if (preview.affected === 0) {
      const run = await PolicyService.recordRun(orgId, policyId || '', triggerSource, 'DONE', 0, 0);
      return { outcome: 'NOOP', runId: run?.run_id || null, actionId: null, approvalId: null, affected: 0, totalAmountPaise: 0, reason: 'nothing to do' };
    }

    if (isOutreach(policy) && isWithinQuietHours(new Date(), settings.quiet_hours_start, settings.quiet_hours_end)) {
      const run = await PolicyService.recordRun(orgId, policyId || '', triggerSource, 'BLOCKED', preview.affected, 0, 'quiet hours');
      return { outcome: 'BLOCKED', runId: run?.run_id || null, actionId: null, approvalId: null, affected: preview.affected, totalAmountPaise: preview.totalAmountPaise, reason: 'quiet hours' };
    }

    const todayCount = await ActionLedger.countToday(orgId);
    if (todayCount >= settings.max_actions_per_day) {
      const run = await PolicyService.recordRun(orgId, policyId || '', triggerSource, 'BLOCKED', preview.affected, 0, 'daily action cap reached');
      return { outcome: 'BLOCKED', runId: run?.run_id || null, actionId: null, approvalId: null, affected: preview.affected, totalAmountPaise: preview.totalAmountPaise, reason: 'daily action cap reached' };
    }

    const decision = resolveExecution(policy, preview.totalAmountPaise);
    const run = await PolicyService.recordRun(orgId, policyId || '', triggerSource, 'DONE', preview.affected, 1);
    const runId = run?.run_id || null;

    const action = await ActionLedger.recordAction({
      orgId,
      policyId,
      runId,
      tool: policy.action.tool,
      entityType: 'policy_target',
      entityId: policy.name,
      channel: Array.isArray(policy.action.args?.channel)
        ? String((policy.action.args.channel as string[])[0])
        : 'internal',
      status: decision.actionStatus === 'READY' ? 'PENDING_APPROVAL' : decision.actionStatus,
      autonomy: policy.autonomy,
      payload: {
        phase: 1,
        summary: summarize(preview),
        affected: preview.affected,
        total_amount_paise: preview.totalAmountPaise,
        samples: preview.samples.slice(0, 3),
        reason: decision.reason || null,
      },
    });

    let approvalId: string | null = null;
    if (decision.needsApproval && action?.action_id) {
      const approval = await ApprovalService.create({
        orgId,
        policyId,
        runId,
        actionId: action.action_id,
        title: policy.name,
        summary: summarize(preview),
        preview: {
          affected: preview.affected,
          totalAmountPaise: preview.totalAmountPaise,
          samples: preview.samples.slice(0, 5),
        },
      });
      approvalId = approval?.approval_id || null;
    }

    return {
      outcome: decision.actionStatus,
      runId,
      actionId: action?.action_id || null,
      approvalId,
      affected: preview.affected,
      totalAmountPaise: preview.totalAmountPaise,
      reason: decision.reason,
    };
  }
}
