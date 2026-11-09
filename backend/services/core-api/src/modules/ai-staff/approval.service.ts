/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Approval inbox (Rule 14 §5: write actions wait for a human)
 *
 * Every APPROVE-level action, and every action above its amount threshold,
 * lands here. A human decides; the linked action moves to READY or SKIPPED.
 * Nothing is sent from this service — it only decides.
 */

import crypto from 'crypto';
import { db } from '../../core/db/pool';
import {
  PolicyValidationError,
  type DryRunPreviewLike,
} from './ai-staff.types';

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
export type ApprovalDecision = 'APPROVE' | 'REJECT';

export interface ApprovalRecord {
  approval_id: string;
  org_id: string;
  policy_id: string | null;
  run_id: string | null;
  action_id: string | null;
  status: ApprovalStatus;
  title: string;
  summary: string | null;
  preview: Record<string, unknown>;
  requested_at: string;
  expires_at: string;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
}

export interface CreateApprovalInput {
  orgId: string;
  policyId?: string | null;
  runId?: string | null;
  actionId?: string | null;
  title: string;
  summary?: string;
  preview?: DryRunPreviewLike | Record<string, unknown>;
}

const EXPIRY_HOURS = 48;

/** Pure guard — also used by the tests, so the rule lives in one place. */
export const assertDecidable = (approval: Pick<ApprovalRecord, 'status' | 'expires_at'>): void => {
  if (approval.status !== 'PENDING') {
    throw new PolicyValidationError(`Ye approval ab PENDING nahi hai (status: ${approval.status})`);
  }
  const expiresAt = new Date(approval.expires_at).getTime();
  if (Number.isFinite(expiresAt) && expiresAt < Date.now()) {
    throw new PolicyValidationError('Ye approval expire ho chuka hai — policy dobara chalayein');
  }
};

export class ApprovalService {
  public static async create(input: CreateApprovalInput): Promise<ApprovalRecord> {
    const approvalId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000).toISOString();

    const res = await db.query(
      `INSERT INTO approval_requests (approval_id, org_id, policy_id, run_id, action_id,
        status, title, summary, preview, expires_at)
       VALUES ($1, $2, $3, $4, $5, 'PENDING', $6, $7, $8, $9)
       RETURNING *`,
      [
        approvalId,
        input.orgId,
        input.policyId || null,
        input.runId || null,
        input.actionId || null,
        input.title.slice(0, 160),
        input.summary || null,
        input.preview || {},
        expiresAt,
      ]
    );
    return res.rows[0] as ApprovalRecord;
  }

  public static async list(orgId: string, status?: string): Promise<ApprovalRecord[]> {
    const wanted = status && status.trim() ? status.trim().toUpperCase() : '';
    const res = wanted
      ? await db.query(
          `SELECT * FROM approval_requests
            WHERE org_id = $1 AND status = $2
            ORDER BY created_at DESC
            LIMIT 100`,
          [orgId, wanted]
        )
      : await db.query(
          `SELECT * FROM approval_requests
            WHERE org_id = $1
            ORDER BY created_at DESC
            LIMIT 100`,
          [orgId]
        );
    return res.rows as ApprovalRecord[];
  }

  public static async get(orgId: string, approvalId: string): Promise<ApprovalRecord | null> {
    const res = await db.query(
      `SELECT * FROM approval_requests WHERE org_id = $1 AND approval_id = $2 LIMIT 1`,
      [orgId, approvalId]
    );
    return (res.rows[0] as ApprovalRecord) || null;
  }

  /**
   * Approve or reject one request. On APPROVE the linked action becomes READY
   * (the sender in slice 2 picks it up); on REJECT it becomes SKIPPED.
   */
  public static async decide(
    orgId: string,
    approvalId: string,
    decision: string,
    userId?: string,
    note?: string
  ): Promise<ApprovalRecord> {
    const wanted = String(decision || '').trim().toUpperCase();
    if (wanted !== 'APPROVE' && wanted !== 'REJECT') {
      throw new PolicyValidationError('decision APPROVE ya REJECT hona chahiye');
    }

    const approval = await this.get(orgId, approvalId);
    if (!approval) throw new PolicyValidationError('Approval is org ke andar nahi mili');
    assertDecidable(approval);

    const nextStatus: ApprovalStatus = wanted === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const decidedAt = new Date().toISOString();

    await db.query(
      `UPDATE approval_requests
          SET status = $3, decided_by = $4, decided_at = $5, decision_note = $6
        WHERE org_id = $1 AND approval_id = $2`,
      [orgId, approvalId, nextStatus, userId || null, decidedAt, (note || '').slice(0, 500) || null]
    );

    if (approval.action_id) {
      await db.query(
        `UPDATE agent_actions SET status = $2 WHERE action_id = $1`,
        [approval.action_id, wanted === 'APPROVE' ? 'READY' : 'SKIPPED']
      );
    }

    return {
      ...approval,
      status: nextStatus,
      decided_by: userId || null,
      decided_at: decidedAt,
      decision_note: (note || '').slice(0, 500) || null,
    };
  }

  /** Marks stale PENDING requests as EXPIRED and skips their actions. */
  public static async expireStale(orgId?: string): Promise<number> {
    const stale = orgId
      ? await db.query(
          `SELECT approval_id, action_id FROM approval_requests
            WHERE org_id = $1 AND status = 'PENDING' AND expires_at < CURRENT_TIMESTAMP
            LIMIT 500`,
          [orgId]
        )
      : await db.query(
          `SELECT approval_id, action_id FROM approval_requests
            WHERE status = 'PENDING' AND expires_at < CURRENT_TIMESTAMP
            LIMIT 500`
        );

    const rows = stale.rows as Array<{ approval_id: string; action_id: string | null }>;
    for (const row of rows) {
      await db.query(`UPDATE approval_requests SET status = 'EXPIRED' WHERE approval_id = $1`, [
        row.approval_id,
      ]);
      if (row.action_id) {
        await db.query(`UPDATE agent_actions SET status = 'SKIPPED' WHERE action_id = $1`, [
          row.action_id,
        ]);
      }
    }
    return rows.length;
  }
}
