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
import { NotFoundError } from './ai-staff.http';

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

  public static async list(orgId: string, status?: string, limit = 100): Promise<ApprovalRecord[]> {
    const wanted = status && status.trim() ? status.trim().toUpperCase() : '';
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
    const res = wanted
      ? await db.query(
          `SELECT * FROM approval_requests
            WHERE org_id = $1 AND status = $2
            ORDER BY created_at DESC
            LIMIT ${safeLimit}`,
          [orgId, wanted]
        )
      : await db.query(
          `SELECT * FROM approval_requests
            WHERE org_id = $1
            ORDER BY created_at DESC
            LIMIT ${safeLimit}`,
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
   * Approve or reject one request.
   *
   * The status change is an atomic claim (`AND status = 'PENDING'`), so two
   * concurrent decisions cannot both win. On APPROVE the linked action becomes
   * READY (slice 2 sends it); on REJECT it becomes SKIPPED. If the action update
   * fails, the approval is reverted so the inbox never shows a decision that
   * did not take effect.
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
    if (!approval) throw new NotFoundError('Approval is org ke andar nahi mili');
    assertDecidable(approval);

    const nextStatus: ApprovalStatus = wanted === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const decidedAt = new Date().toISOString();
    const trimmedNote = (note || '').slice(0, 500) || null;

    const claim = await db.query(
      `UPDATE approval_requests
          SET status = $3, decided_by = $4, decided_at = $5, decision_note = $6,
              updated_at = CURRENT_TIMESTAMP
        WHERE org_id = $1 AND approval_id = $2 AND status = 'PENDING'
        RETURNING approval_id`,
      [orgId, approvalId, nextStatus, userId || null, decidedAt, trimmedNote]
    );
    if (claim.rows.length === 0) {
      throw new PolicyValidationError('Ye approval kisi aur ne pehle hi decide kar diya — inbox refresh karein');
    }

    if (approval.action_id) {
      try {
        await db.query(
          `UPDATE agent_actions SET status = $2 WHERE action_id = $1 AND org_id = $3`,
          [approval.action_id, wanted === 'APPROVE' ? 'READY' : 'SKIPPED', orgId]
        );
      } catch (err) {
        // Compensating revert: the decision must not survive a failed action write.
        await db
          .query(
            `UPDATE approval_requests
                SET status = 'PENDING', decided_by = NULL, decided_at = NULL, decision_note = NULL
              WHERE org_id = $1 AND approval_id = $2`,
            [orgId, approvalId]
          )
          .catch(() => undefined);
        throw err;
      }
    }

    return {
      ...approval,
      status: nextStatus,
      decided_by: userId || null,
      decided_at: decidedAt,
      decision_note: trimmedNote,
    };
  }

  /** Marks stale PENDING requests as EXPIRED and skips their actions (bulk). */
  public static async expireStale(orgId?: string): Promise<number> {
    const claimed = orgId
      ? await db.query(
          `UPDATE approval_requests
              SET status = 'EXPIRED', updated_at = CURRENT_TIMESTAMP
            WHERE org_id = $1 AND status = 'PENDING' AND expires_at < CURRENT_TIMESTAMP
            RETURNING action_id`,
          [orgId]
        )
      : await db.query(
          `UPDATE approval_requests
              SET status = 'EXPIRED', updated_at = CURRENT_TIMESTAMP
            WHERE status = 'PENDING' AND expires_at < CURRENT_TIMESTAMP
            RETURNING action_id`
        );

    const actionIds = (claimed.rows as Array<{ action_id: string | null }>)
      .map((row) => row.action_id)
      .filter((id): id is string => !!id);

    if (actionIds.length > 0 && orgId) {
      await db.query(
        `UPDATE agent_actions SET status = 'SKIPPED'
          WHERE action_id = ANY($1::uuid[]) AND org_id = $2`,
        [actionIds, orgId]
      );
    } else if (actionIds.length > 0) {
      // Platform-wide sweep (cron only): no tenant to scope to.
      await db.query(
        `UPDATE agent_actions SET status = 'SKIPPED' WHERE action_id = ANY($1::uuid[])`,
        [actionIds]
      );
    }

    return claimed.rows.length;
  }
}
