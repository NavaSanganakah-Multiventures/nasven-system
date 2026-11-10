/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Policy contract, autonomy levels and validation primitives
 *
 * One schema serves every module: trigger + scope + condition + action +
 * autonomy + limits. The same JSON is what the NL compiler produces, what the
 * validator checks, what the dry-run previews and what the dispatcher runs.
 */

import { z } from 'zod';

export const AUTONOMY_LEVELS = ['SUGGEST', 'APPROVE', 'AUTO', 'FULL'] as const;
export type AutonomyLevel = (typeof AUTONOMY_LEVELS)[number];

export const POLICY_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED'] as const;
export type PolicyStatus = (typeof POLICY_STATUSES)[number];

export const TRIGGER_TYPES = ['schedule', 'event', 'threshold'] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];

export const ACTION_STATUSES = [
  'SUGGESTED',
  'PENDING_APPROVAL',
  'READY',
  'PARTIAL',
  'SENT',
  'FAILED',
  'SKIPPED',
  'BLOCKED',
] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export const autonomyRank = (level: AutonomyLevel): number => AUTONOMY_LEVELS.indexOf(level);

/** True when `level` is allowed by the organization's ceiling. */
export const isWithinCeiling = (level: AutonomyLevel, ceiling: AutonomyLevel): boolean =>
  autonomyRank(level) >= 0 && autonomyRank(level) <= autonomyRank(ceiling);

const AutonomySchema = z.enum(['SUGGEST', 'APPROVE', 'AUTO', 'FULL']);

export const PolicyConditionSchema = z.object({
  field: z.string().min(2).max(60),
  op: z.enum(['>', '>=', '<', '<=', '=', '!=']),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export const PolicyTriggerSchema = z
  .object({
    type: z.enum(['schedule', 'event', 'threshold']),
    /** schedule: standard 5-field cron ("0 9 * * 1") */
    cron: z.string().min(5).max(80).optional(),
    /** event: one of EVENT_TYPES */
    event: z.string().min(3).max(60).optional(),
    /** threshold: field scanned on every sweep */
    field: z.string().min(2).max(60).optional(),
  })
  .refine(
    (t) =>
      (t.type === 'schedule' && !!t.cron) ||
      (t.type === 'event' && !!t.event) ||
      (t.type === 'threshold' && !!t.field),
    { message: 'trigger ke type ke hisaab se cron/event/field zaroori hai' }
  );

export const PolicyLimitsSchema = z.object({
  maxPerDay: z.number().int().positive().max(5000).optional(),
  quietHours: z.tuple([z.string(), z.string()]).optional(),
  monthlyCostCapPaise: z.number().int().positive().max(100_000_000).optional(),
});

export const PolicySchema = z.object({
  name: z.string().min(3).max(120),
  trigger: PolicyTriggerSchema,
  scope: z.record(z.string(), z.any()).default({}),
  condition: PolicyConditionSchema.optional(),
  action: z.object({
    tool: z.string().min(3).max(80),
    args: z.record(z.string(), z.any()).default({}),
  }),
  autonomy: AutonomySchema,
  limits: PolicyLimitsSchema.default({}),
  stopWhen: z.array(z.object({ event: z.string().min(3).max(60) })).default([]),
  escalate: z
    .object({
      afterDays: z.number().int().positive().max(365).optional(),
      action: z.string().min(3).max(80).optional(),
      autonomy: AutonomySchema.optional(),
    })
    .optional(),
});

export type AgentPolicy = z.infer<typeof PolicySchema>;

export interface CompiledPolicy {
  policy: AgentPolicy;
  warnings: string[];
}

export interface CompileResult extends CompiledPolicy {
  intentText: string;
  compiledBy: 'deterministic' | 'ai';
}

export class PolicyValidationError extends Error {
  public readonly code = 'POLICY_INVALID';

  constructor(message: string, public readonly details: string[] = []) {
    super(message);
    this.name = 'PolicyValidationError';
  }
}

export class PolicyBlockedError extends Error {
  public readonly code = 'AI_KILL_SWITCH_ON';

  constructor(message = 'AI Staff is paused for this organization (kill switch is on)') {
    super(message);
    this.name = 'PolicyBlockedError';
  }
}

/** Minimal shape of a dry-run preview, shared without importing the dry-run module. */
export interface DryRunPreviewLike {
  supported?: boolean;
  affected?: number;
  totalAmountPaise?: number;
  samples?: Array<{ label: string; detail: string }>;
  note?: string;
}

export interface OrgAiSettings {
  org_id: string;
  autonomy_ceiling: AutonomyLevel;
  timezone: string;
  default_language: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  max_actions_per_day: number;
  max_calls_per_day: number;
  monthly_cost_cap_paise: number;
  kill_switch: boolean;
}

export const DEFAULT_SETTINGS: Omit<OrgAiSettings, 'org_id'> = {
  autonomy_ceiling: 'APPROVE',
  timezone: 'Asia/Kolkata',
  default_language: 'hi',
  quiet_hours_start: '21:00',
  quiet_hours_end: '09:00',
  max_actions_per_day: 200,
  max_calls_per_day: 20,
  monthly_cost_cap_paise: 100000,
  kill_switch: false,
};
