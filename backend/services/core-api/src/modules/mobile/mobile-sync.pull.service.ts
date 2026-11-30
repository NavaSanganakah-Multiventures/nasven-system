/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Mobile Sync — Delta Pull & Status Summary Service
 * Rule 12 (< 250 lines) and Rule 18 (uses core/db/pool adapter only).
 */

import { db } from '../../core/db/pool';
import { toWireEnvelope } from './mobile-sync.logic';
import {
  MobileSyncError,
  type MobileAppName,
  type MobileSyncRecordRow,
  type SyncAuditRow,
  type SyncPullResult,
} from './mobile-sync.types';

type PullRow = MobileSyncRecordRow & { db_updated_at?: string };

export async function pullMobileChanges(input: {
  orgId: string;
  appName: MobileAppName;
  since?: string | null;
  limit: number;
}): Promise<SyncPullResult> {
  let sinceIso: string | null = null;
  if (input.since && input.since.trim()) {
    const ms = Date.parse(input.since);
    if (!Number.isFinite(ms)) {
      throw new MobileSyncError('INVALID_SINCE', 'since must be a valid ISO-8601 timestamp.', 400);
    }
    sinceIso = input.since.trim();
  }

  const cols = `*, TO_CHAR(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS db_updated_at`;
  const runPull = async (
    q: <T = any>(text: string, params?: unknown[]) => Promise<{ rows: T[] }>
  ) => {
    const preClock = await q<{ now: string }>(
      `SELECT TO_CHAR(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS now`
    );
    const res = sinceIso
      ? await q<PullRow>(
          `SELECT ${cols} FROM mobile_sync_records
            WHERE org_id = $1 AND app_name = $2 AND updated_at > $3::timestamptz
            ORDER BY updated_at ASC, id ASC
            LIMIT $4`,
          [input.orgId, input.appName, sinceIso, input.limit]
        )
      : await q<PullRow>(
          `SELECT ${cols} FROM mobile_sync_records
            WHERE org_id = $1 AND app_name = $2
            ORDER BY updated_at ASC, id ASC
            LIMIT $3`,
          [input.orgId, input.appName, input.limit]
        );
    const last = res.rows.length > 0 ? res.rows[res.rows.length - 1] : null;
    const lastRowTs =
      last?.db_updated_at || (last ? new Date(last.updated_at).toISOString() : null);
    // Never advance an empty pull cursor past concurrent uncommitted writes.
    const serverTime =
      lastRowTs || sinceIso || preClock.rows[0]?.now || new Date().toISOString();
    return { changes: res.rows.map(toWireEnvelope), serverTime };
  };

  return db.isMock
    ? runPull((t, p) => db.query(t, p))
    : db.transaction(async (q) => {
        await q('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        return runPull(q);
      });
}

export async function getMobileSyncSummary(orgId: string, appName: MobileAppName) {
  const counts = await db.query<{ total: string; active: string; deleted: string; conflicts: string }>(
    `SELECT COUNT(*)::text AS total,
            COUNT(*) FILTER (WHERE NOT is_deleted)::text AS active,
            COUNT(*) FILTER (WHERE is_deleted)::text AS deleted,
            COUNT(*) FILTER (WHERE sync_status = 'CONFLICT')::text AS conflicts
       FROM mobile_sync_records
      WHERE org_id = $1 AND app_name = $2`,
    [orgId, appName]
  );
  const conflictsRes = await db.query<SyncAuditRow>(
    `SELECT id, org_id, table_name, record_id, action, outcome, device_id,
            client_updated_at, server_updated_at, details, created_at
       FROM sync_audit_logs
      WHERE org_id = $1 AND app_name = $2 AND action IN ('CONFLICT_FLAGGED', 'PUSH_REJECTED')
      ORDER BY created_at DESC
      LIMIT 25`,
    [orgId, appName]
  );
  const row = counts.rows[0] || { total: '0', active: '0', deleted: '0', conflicts: '0' };
  return {
    orgId,
    appName,
    totalRecords: Number(row.total),
    activeRecords: Number(row.active),
    deletedTombstones: Number(row.deleted),
    conflictRecords: Number(row.conflicts),
    recentConflictAudits: conflictsRes.rows,
  };
}
