/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Policy executor (the safe middle between "policy" and "send")
 *
 * One execution does, in order:
 *   1. event idempotency  -> a retried event never produces a second action
 *   2. kill switch        -> BLOCKED run, nothing else
 *   3. dry-run            -> how many entities / how much money
 *   4. no-op guard        -> affected === 0 means nothing to do
 *   5. quiet hours        -> outreach tools wait (organization clock)
 *   6. daily action cap   -> BLOCKED run, owner must notice
 *   7. autonomy mapping   -> SUGGESTED / PENDING_APPROVAL / READY
 *   8. ledger + approval  -> agent_actions (+ approval_requests when needed)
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
import {
  isOutreachPolicy,
  isWithinQuietHours,
  resolveExecution,
  type ActionStatusOut,
} from './policy.rules';
import type { AgentPolicy } from './ai-staff.types';

// Re-exported for callers that only need the rules (tests, dashboard helpers).
export { isWithinQuietHours, resolveExecution };

export type TriggerSource = 'SCHEDULE' | 'EVENT' | 'THRESHOLD' | 'MANUAL';
export type ExecutionOutcome = 'BLOCKED' | 'NOOP' | 'DUPLICATE' | ActionStatusOut;

export interface ExecutionResult {
  outcome: ExecutionOutcome;
  runId: string | null;
  actionId: string | null;
  approvalId: string | null;
  affected: number;
  totalAmountPaise: number;
  reason?: string;
}

export interface ExecuteOptions {
  /** Outbox event id — makes a retried event idempotent. */
  sourceEventId?: string | null;
}

const summarize = (preview: DryRunPreview): string => {
  const amount = preview.totalAmountPaise
    ? ` · ₹${(preview.totalAmountPaise / 100).toLocaleString('en-IN')}`
    : '';
  const names = preview.samples.slice(0, 3).map((sample) => sample.label).join(', ');
  return `${preview.affected} entities${amount}${names ? ` · ${names}` : ''}`;
};

const blocked = (runId: string | null, reason: string, affected = 0, totalAmountPaise = 0): ExecutionResult => ({
  outcome: 'BLOCKED',
  runId,
  actionId: null,
  approvalId: null,
  affected,
  totalAmountPaise,
  reason,
});

export class PolicyExecutor {
  public static async execute(
    orgId: string,
    policy: AgentPolicy,
    policyId: string | null,
    triggerSource: TriggerSource = 'MANUAL',
    options: ExecuteOptions = {}
  ): Promise<ExecutionResult> {
    const settings = await AutonomyService.getSettings(orgId);
    const sourceEventId = options.sourceEventId || null;

    // 1. Idempotency: the same event must not be handled twice (dispatcher retry).
    if (sourceEventId && (await PolicyService.hasRunForEvent(orgId, policyId, sourceEventId))) {
      return {
        outcome: 'DUPLICATE',
        runId: null,
        actionId: null,
        approvalId: null,
        affected: 0,
        totalAmountPaise: 0,
        reason: 'event already handled',
      };
    }

    // 2. Kill switch.
    if (settings.kill_switch) {
      const run = await PolicyService.recordRun(orgId, policyId, triggerSource, 'BLOCKED', 0, 0, 'kill switch on', sourceEventId);
      return blocked(run?.run_id || null, 'kill switch on');
    }

    // 3. Dry-run.
    const preview = await dryRunPolicy(policy, orgId);
    if (!preview.supported) {
      const run = await PolicyService.recordRun(orgId, policyId, triggerSource, 'DONE', 0, 0, 'dry-run unavailable', sourceEventId);
      return { outcome: 'NOOP', runId: run?.run_id || null, actionId: null, approvalId: null, affected: 0, totalAmountPaise: 0, reason: 'dry-run unavailable' };
    }

    // 4. Nothing to do.
    if (preview.affected === 0) {
      const run = await PolicyService.recordRun(orgId, policyId, triggerSource, 'DONE', 0, 0, undefined, sourceEventId);
      return { outcome: 'NOOP', runId: run?.run_id || null, actionId: null, approvalId: null, affected: 0, totalAmountPaise: 0, reason: 'nothing to do' };
    }

    // 5. Quiet hours on the organization's clock.
    if (
      isOutreachPolicy(policy) &&
      isWithinQuietHours(new Date(), settings.quiet_hours_start, settings.quiet_hours_end, settings.timezone)
    ) {
      const run = await PolicyService.recordRun(orgId, policyId, triggerSource, 'BLOCKED', preview.affected, 0, 'quiet hours', sourceEventId);
      return blocked(run?.run_id || null, 'quiet hours', preview.affected, preview.totalAmountPaise);
    }

    // 6. Daily action cap (executed actions only, local day).
    const todayCount = await ActionLedger.countToday(orgId, settings.timezone);
    if (todayCount >= settings.max_actions_per_day) {
      const run = await PolicyService.recordRun(orgId, policyId, triggerSource, 'BLOCKED', preview.affected, 0, 'daily action cap reached', sourceEventId);
      return blocked(run?.run_id || null, 'daily action cap reached', preview.affected, preview.totalAmountPaise);
    }

    // 7. Autonomy mapping.
    const decision = resolveExecution(policy, preview.totalAmountPaise);
    const actioned = decision.needsApproval || decision.actionStatus === 'SUGGESTED' ? 0 : 1;
    const run = await PolicyService.recordRun(
      orgId,
      policyId,
      triggerSource,
      'DONE',
      preview.affected,
      actioned,
      undefined,
      sourceEventId
    );
    const runId = run?.run_id || null;

    // 8. Ledger + approval. READY stays READY — the sender in slice 2 picks it up.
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
      status: decision.actionStatus,
      autonomy: policy.autonomy,
      payload: {
        phase: 1,
        summary: summarize(preview),
        affected: preview.affected,
        total_amount_paise: preview.totalAmountPaise,
        samples: preview.samples.slice(0, 3),
        reason: decision.reason || null,
        source_event_id: sourceEventId,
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
