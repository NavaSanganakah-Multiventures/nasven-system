/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Sovereign Offline Mobile Delta Sync — Immutable Sync Audit Writer
 * Rule 12 compliant (< 250 lines).
 */

import type { DbQueryResult } from '../../core/adapters/db';
import type { MobileAppName } from './mobile-sync.types';

export type SyncQueryFn = <T = any>(
  text: string,
  params?: unknown[]
) => Promise<DbQueryResult<T>>;

export async function writeSyncAudit(
  q: SyncQueryFn,
  params: {
    orgId: string;
    userId: string;
    deviceId: string | null;
    appName: MobileAppName;
    tableName: string;
    recordId: string;
    action: string;
    outcome: string;
    clientUpdatedAt?: string | null;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  await q(
    `INSERT INTO sync_audit_logs
       (org_id, actor_user_id, device_id, app_name, table_name, record_id,
        action, outcome, client_updated_at, server_updated_at, details)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, $10::jsonb)`,
    [
      params.orgId,
      params.userId,
      params.deviceId,
      params.appName,
      params.tableName,
      params.recordId,
      params.action,
      params.outcome,
      params.clientUpdatedAt ?? null,
      JSON.stringify(params.details ?? {}),
    ]
  );
}
