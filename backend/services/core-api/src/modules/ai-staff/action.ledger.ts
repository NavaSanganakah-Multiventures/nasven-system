/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Action ledger (what the AI proposed or did) and outcome links
 */

import crypto from 'crypto';
import { db } from '../../core/db/pool';
import type { ActionStatus, AutonomyLevel } from './ai-staff.types';

export interface RecordActionInput {
  orgId: string;
  policyId?: string | null;
  runId?: string | null;
  tool: string;
  entityType?: string | null;
  entityId?: string | null;
  channel?: string | null;
  status?: ActionStatus;
  autonomy?: AutonomyLevel | null;
  costPaise?: number;
  payload?: Record<string, unknown>;
}

export interface RecordOutcomeInput {
  orgId: string;
  actionId: string;
  event: string;
  valuePaise?: number;
  attributed?: boolean;
}

export class ActionLedger {
  public static async recordAction(input: RecordActionInput): Promise<any> {
    const res = await db.query(
      `INSERT INTO agent_actions (action_id, org_id, policy_id, run_id, tool, entity_type, entity_id,
        channel, status, autonomy, cost_paise, payload)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        crypto.randomUUID(),
        input.orgId,
        input.policyId || null,
        input.runId || null,
        input.tool,
        input.entityType || null,
        input.entityId || null,
        input.channel || null,
        input.status || 'PENDING_APPROVAL',
        input.autonomy || null,
        input.costPaise || 0,
        input.payload || {},
      ]
    );
    return res.rows[0];
  }

  public static async recordOutcome(input: RecordOutcomeInput): Promise<any> {
    const res = await db.query(
      `INSERT INTO action_outcomes (org_id, action_id, event, value_paise, attributed)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [input.orgId, input.actionId, input.event, input.valuePaise || 0, input.attributed ?? true]
    );
    return res.rows[0];
  }

  /** How many actions this org already produced today (daily cap enforcement). */
  public static async countToday(orgId: string): Promise<number> {
    const res = await db.query(
      `SELECT action_id FROM agent_actions
        WHERE org_id = $1 AND created_at >= CURRENT_DATE
        LIMIT 5000`,
      [orgId]
    );
    return res.rows.length;
  }

  public static async listActions(orgId: string, limit = 50): Promise<any[]> {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const res = await db.query(
      `SELECT action_id, policy_id, tool, entity_type, entity_id, channel, status, autonomy,
              cost_paise, created_at
         FROM agent_actions
        WHERE org_id = $1
        ORDER BY created_at DESC
        LIMIT ${safeLimit}`,
      [orgId]
    );
    return res.rows;
  }
}
