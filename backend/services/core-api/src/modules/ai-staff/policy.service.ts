/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Policy lifecycle: compile -> preview -> save -> activate -> run log
 *
 * Nothing is activated without a dry-run preview, and nothing runs while the
 * organization's kill switch is on.
 */

import crypto from 'crypto';
import { db } from '../../core/db/pool';
import { AutonomyService } from './autonomy.service';
import { compilePolicy } from './policy.compiler';
import { dryRunPolicy, DryRunPreview } from './policy.dryrun';
import {
  AgentPolicy,
  CompileResult,
  OrgAiSettings,
  PolicyBlockedError,
  PolicyStatus,
  PolicyValidationError,
} from './ai-staff.types';

export interface PolicyRecord {
  policy_id: string;
  org_id: string;
  name: string;
  intent_text: string;
  policy: AgentPolicy;
  autonomy: string;
  status: PolicyStatus;
  trigger_type: string;
  created_at: string;
  updated_at: string;
}

export interface CompilePreview {
  compiled: CompileResult;
  preview: DryRunPreview;
}

const VALID_STATUSES: PolicyStatus[] = ['DRAFT', 'ACTIVE', 'PAUSED'];

export class PolicyService {
  /** Compile + dry-run without saving anything (the "main ye samjha" card). */
  public static async preview(orgId: string, text: string): Promise<CompilePreview> {
    const settings = await AutonomyService.getSettings(orgId);
    const compiled = await compilePolicy(text, settings);
    const preview = await dryRunPolicy(compiled.policy, orgId);
    return { compiled, preview };
  }

  /** Compiles, previews, then stores the policy (DRAFT by default). */
  public static async create(
    orgId: string,
    text: string,
    userId?: string,
    activate = false
  ): Promise<{ record: PolicyRecord; preview: DryRunPreview; warnings: string[] }> {
    const settings = await AutonomyService.getSettings(orgId);
    if (activate) AutonomyService.assertNotPaused(settings);

    const compiled = await compilePolicy(text, settings);
    const preview = await dryRunPolicy(compiled.policy, orgId);
    const status: PolicyStatus = activate ? 'ACTIVE' : 'DRAFT';

    const policyId = crypto.randomUUID();
    const res = await db.query(
      `INSERT INTO agent_policies (policy_id, org_id, name, intent_text, policy, autonomy, status,
        trigger_type, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        policyId,
        orgId,
        compiled.policy.name,
        text,
        compiled.policy,
        compiled.policy.autonomy,
        status,
        compiled.policy.trigger.type,
        userId || null,
      ]
    );
    const record = res.rows[0] as PolicyRecord;

    await db.query(
      `INSERT INTO policy_versions (org_id, policy_id, version, intent_text, policy, changed_by, change_reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [orgId, record.policy_id, 1, text, compiled.policy, userId || null, 'initial compile']
    );

    return { record, preview, warnings: compiled.warnings };
  }

  public static async list(orgId: string): Promise<PolicyRecord[]> {
    const res = await db.query(
      `SELECT policy_id, name, intent_text, policy, autonomy, status, trigger_type,
              last_run_at, created_at, updated_at
         FROM agent_policies
        WHERE org_id = $1
        ORDER BY created_at DESC
        LIMIT 200`,
      [orgId]
    );
    return res.rows as PolicyRecord[];
  }

  public static async get(orgId: string, policyId: string): Promise<PolicyRecord | null> {
    const res = await db.query(
      `SELECT * FROM agent_policies WHERE org_id = $1 AND policy_id = $2 LIMIT 1`,
      [orgId, policyId]
    );
    return (res.rows[0] as PolicyRecord) || null;
  }

  /** ACTIVATE / PAUSE / DRAFT. Activation is refused while the kill switch is on. */
  public static async setStatus(
    orgId: string,
    policyId: string,
    status: string,
    userId?: string
  ): Promise<PolicyRecord> {
    const next = String(status).toUpperCase() as PolicyStatus;
    if (!VALID_STATUSES.includes(next)) {
      throw new PolicyValidationError(`status ${status} valid nahi — DRAFT | ACTIVE | PAUSED`);
    }

    const settings: OrgAiSettings = await AutonomyService.getSettings(orgId);
    if (next === 'ACTIVE') AutonomyService.assertNotPaused(settings);

    const existing = await this.get(orgId, policyId);
    if (!existing) throw new PolicyValidationError('Policy is org ke andar nahi mili');

    await db.query(
      `UPDATE agent_policies
          SET status = $3, updated_at = CURRENT_TIMESTAMP
        WHERE org_id = $1 AND policy_id = $2`,
      [orgId, policyId, next]
    );
    return (await this.get(orgId, policyId)) as PolicyRecord;
  }

  public static async dryRun(orgId: string, policyId: string): Promise<DryRunPreview> {
    const record = await this.get(orgId, policyId);
    if (!record) throw new PolicyValidationError('Policy is org ke andar nahi mili');
    return dryRunPolicy(record.policy, orgId);
  }

  /** Records one execution attempt of a policy. */
  public static async recordRun(
    orgId: string,
    policyId: string | null,
    triggerSource: 'SCHEDULE' | 'EVENT' | 'THRESHOLD' | 'MANUAL',
    status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' | 'BLOCKED',
    affected = 0,
    actioned = 0,
    error?: string,
    sourceEventId?: string | null
  ): Promise<any> {
    const runId = crypto.randomUUID();
    const res = await db.query(
      `INSERT INTO policy_runs (run_id, org_id, policy_id, status, trigger_source, affected_count,
        actioned_count, error, source_event_id, started_at, finished_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING *`,
      [runId, orgId, policyId, status, triggerSource, affected, actioned, error || null, sourceEventId || null]
    );
    return res.rows[0];
  }

  /** True when this policy already handled that event (retry-safe). */
  public static async hasRunForEvent(
    orgId: string,
    policyId: string | null,
    sourceEventId: string
  ): Promise<boolean> {
    if (!policyId) return false;
    const res = await db.query(
      `SELECT run_id FROM policy_runs
        WHERE org_id = $1 AND policy_id = $2 AND source_event_id = $3
        LIMIT 1`,
      [orgId, policyId, sourceEventId]
    );
    return res.rows.length > 0;
  }

  /** Active policies whose event trigger matches (used by the event dispatcher). */
  public static async activePoliciesForEvent(
    orgId: string,
    eventType: string
  ): Promise<PolicyRecord[]> {
    const res = await db.query(
      `SELECT * FROM agent_policies
        WHERE org_id = $1 AND status = 'ACTIVE' AND trigger_type = 'event'
        LIMIT 100`,
      [orgId]
    );
    return (res.rows as PolicyRecord[]).filter(
      (record) => record.policy?.trigger?.event === eventType
    );
  }

  public static assertNotPaused(settings: OrgAiSettings): void {
    if (settings.kill_switch) throw new PolicyBlockedError();
  }
}
