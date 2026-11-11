/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Audit Trail (Rule 16 §6, Rule 15)
 *
 * Append-only. Every human and agent action lands here; nothing updates or
 * deletes a row, so the trail cannot be edited after the fact.
 */

import { db } from '../../core/db/pool';
import { scrubMeta } from './portal.audit.scrub';

export type PortalActorType = 'HUMAN' | 'AGENT';

export interface PortalAuditEntry {
  id: string;
  orgId: string;
  actor: string;
  actorType: PortalActorType;
  action: string;
  target: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface PortalAuditInput {
  orgId: string;
  actor: string;
  actorType: PortalActorType;
  action: string;
  target: string;
  meta?: Record<string, unknown>;
}

/** Bounds so a stray caller cannot write a megabyte of JSON into the trail. */
const MAX_FIELD = 150;
const MAX_ACTIONS_LIST = 200;

function clip(value: string, max = MAX_FIELD): string {
  return String(value ?? '').trim().slice(0, max);
}

export class PortalAuditService {
  /** Writes one audit row. Returns the stored entry, or null on failure. */
  public static async record(input: PortalAuditInput): Promise<PortalAuditEntry | null> {
    const res = await db.query(
      `INSERT INTO portal_audit_log (org_id, actor, actor_type, action, target, meta_jsonb)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       RETURNING id, org_id, actor, actor_type, action, target, meta_jsonb, created_at`,
      [
        input.orgId,
        clip(input.actor),
        input.actorType,
        clip(input.action, 100),
        clip(input.target),
        JSON.stringify(scrubMeta(input.meta)),
      ]
    );
    const row = res.rows[0] as Record<string, any> | undefined;
    if (!row) return null;
    return {
      id: row.id,
      orgId: row.org_id,
      actor: row.actor,
      actorType: row.actor_type,
      action: row.action,
      target: row.target,
      meta: row.meta_jsonb ?? {},
      createdAt: row.created_at,
    };
  }

  /**
   * Records an action without ever throwing into the caller's path: an audit
   * write must not turn a successful deploy into a failed request. A failed
   * audit write is logged loudly instead of being swallowed.
   */
  public static async recordSafely(input: PortalAuditInput): Promise<void> {
    try {
      await this.record(input);
    } catch (err: any) {
      console.error('[PORTAL-AUDIT] failed to write audit row:', err?.message || err);
    }
  }

  /** Timeline for one client organization, newest first (bounded, Rule 10 §1.3). */
  public static async listByOrg(orgId: string, limit = 50): Promise<PortalAuditEntry[]> {
    const bounded = Math.min(Math.max(Number(limit) || 50, 1), MAX_ACTIONS_LIST);
    const res = await db.query(
      `SELECT id, org_id, actor, actor_type, action, target, meta_jsonb, created_at
       FROM portal_audit_log
       WHERE org_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [orgId, bounded]
    );
    return res.rows.map((row: Record<string, any>) => ({
      id: row.id,
      orgId: row.org_id,
      actor: row.actor,
      actorType: row.actor_type,
      action: row.action,
      target: row.target,
      meta: row.meta_jsonb ?? {},
      createdAt: row.created_at,
    }));
  }
}
