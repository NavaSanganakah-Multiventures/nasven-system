/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Sovereign Offline Mobile Delta Sync — Push & Org Resolution Service
 * Rule 12 (< 250 lines) and Rule 18 (uses core/db/pool adapter only).
 */

import { db } from '../../core/db/pool';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware';
import {
  upsertCrmContactFromClient,
  writeSyncAudit,
  type SyncQueryFn,
} from './mobile-sync.crm';
import { decidePushAction, validateIncomingEnvelope } from './mobile-sync.logic';
import {
  MobileSyncError,
  UUID_RE,
  type MobileAppName,
  type MobileSyncRecordRow,
  type NormalizedSyncEnvelope,
  type SyncPushResult,
} from './mobile-sync.types';

export { getMobileSyncSummary, pullMobileChanges } from './mobile-sync.pull.service';

export async function resolveAuthorizedOrgId(
  user: AuthenticatedUser,
  requestedOrgId?: string | null
): Promise<string> {
  const clean = requestedOrgId?.trim() || '';
  if (clean && !UUID_RE.test(clean)) {
    throw new MobileSyncError('INVALID_ORG_ID', 'Invalid organization ID format.', 400);
  }
  const targetOrg = clean || user.orgId || '';
  if (!targetOrg) {
    throw new MobileSyncError('ORG_REQUIRED', 'Active organization ID is required.', 403);
  }
  if (user.isSuperAdmin || (user.orgId && targetOrg.toLowerCase() === user.orgId.toLowerCase())) {
    return targetOrg.toLowerCase();
  }

  const membership = await db.query<{ org_id: string }>(
    `SELECT org_id FROM organization_members WHERE org_id = $1 AND user_id = $2 LIMIT 1`,
    [targetOrg, user.userId]
  );
  if (!membership.rows[0]) {
    throw new MobileSyncError(
      'ORG_FORBIDDEN',
      'You do not belong to the requested organization.',
      403
    );
  }
  return targetOrg.toLowerCase();
}

async function processPushItem(
  q: SyncQueryFn,
  ctx: { orgId: string; userId: string; appName: MobileAppName; deviceId: string | null },
  item: NormalizedSyncEnvelope
): Promise<'accepted' | 'rejected'> {
  const existingRes = await q<MobileSyncRecordRow>(
    `SELECT * FROM mobile_sync_records
      WHERE org_id = $1 AND app_name = $2 AND table_name = $3 AND id = $4
      LIMIT 1`,
    [ctx.orgId, ctx.appName, item.table, item.id]
  );
  const existing = existingRes.rows[0] ?? null;
  const decision = decidePushAction(existing, item, ctx.deviceId);

  if (decision.kind === 'REJECT_CONFLICT') {
    await q(
      `UPDATE mobile_sync_records
          SET sync_status = 'CONFLICT'
        WHERE org_id = $1 AND app_name = $2 AND table_name = $3 AND id = $4`,
      [ctx.orgId, ctx.appName, item.table, item.id]
    );
    await writeSyncAudit(q, {
      orgId: ctx.orgId,
      userId: ctx.userId,
      deviceId: ctx.deviceId,
      appName: ctx.appName,
      tableName: item.table,
      recordId: item.id,
      action: decision.auditAction,
      outcome: decision.outcome,
      clientUpdatedAt: item.updatedAtIso,
      details: { incomingFeePaise: item.payload.fee_paise ?? null },
    });
    return 'rejected';
  }

  if (decision.kind === 'KEEP_DELETED') {
    if (decision.bumpServerClock) {
      await q(
        `UPDATE mobile_sync_records
            SET updated_at = clock_timestamp()
          WHERE org_id = $1 AND app_name = $2 AND table_name = $3 AND id = $4`,
        [ctx.orgId, ctx.appName, item.table, item.id]
      );
    }
    await writeSyncAudit(q, {
      orgId: ctx.orgId,
      userId: ctx.userId,
      deviceId: ctx.deviceId,
      appName: ctx.appName,
      tableName: item.table,
      recordId: item.id,
      action: decision.auditAction,
      outcome: decision.outcome,
      clientUpdatedAt: item.updatedAtIso,
    });
    return 'accepted';
  }

  if (decision.kind === 'UPSERT') {
    const crmContactId =
      item.table === 'clients' && !item.isDeleted
        ? await upsertCrmContactFromClient(q, ctx.orgId, item.id, item.payload)
        : existing?.crm_contact_id ?? null;

    await q(
      `INSERT INTO mobile_sync_records
         (org_id, app_name, table_name, id, owner_user_id, device_id, payload,
          sync_status, is_deleted, client_created_at, client_updated_at, crm_contact_id, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 'SYNCED', $8, $9, $10, $11, clock_timestamp())
       ON CONFLICT (org_id, app_name, table_name, id) DO UPDATE
         SET owner_user_id = EXCLUDED.owner_user_id,
             device_id = EXCLUDED.device_id,
             payload = EXCLUDED.payload,
             sync_status = 'SYNCED',
             is_deleted = EXCLUDED.is_deleted,
             client_updated_at = EXCLUDED.client_updated_at,
             crm_contact_id = COALESCE(EXCLUDED.crm_contact_id, mobile_sync_records.crm_contact_id),
             updated_at = CASE
               WHEN $12::boolean THEN clock_timestamp()
               ELSE mobile_sync_records.updated_at
             END`,
      [
        ctx.orgId,
        ctx.appName,
        item.table,
        item.id,
        ctx.userId,
        ctx.deviceId,
        JSON.stringify(item.payload),
        item.isDeleted,
        item.createdAtIso,
        item.updatedAtIso,
        crmContactId,
        decision.bumpServerClock,
      ]
    );
  }

  await writeSyncAudit(q, {
    orgId: ctx.orgId,
    userId: ctx.userId,
    deviceId: ctx.deviceId,
    appName: ctx.appName,
    tableName: item.table,
    recordId: item.id,
    action: decision.auditAction,
    outcome: decision.outcome,
    clientUpdatedAt: item.updatedAtIso,
  });
  return 'accepted';
}

export async function pushMobileChanges(input: {
  orgId: string;
  userId: string;
  appName: MobileAppName;
  deviceId: string | null;
  rawChanges: unknown[];
}): Promise<SyncPushResult> {
  const accepted: string[] = [];
  const rejected: string[] = [];
  const runBatch = async (q: SyncQueryFn) => {
    for (const raw of input.rawChanges) {
      const checked = validateIncomingEnvelope(raw, input.orgId);
      if (!checked.ok) {
        if (checked.id) rejected.push(checked.id);
        continue;
      }
      const status = await processPushItem(q, input, checked.value);
      if (status === 'accepted') accepted.push(checked.value.id);
      else rejected.push(checked.value.id);
    }
    const clock = await q<{ now: string }>(
      `SELECT TO_CHAR(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS now`
    );
    return clock.rows[0]?.now || new Date().toISOString();
  };

  const serverTime = db.isMock
    ? await runBatch((t, p) => db.query(t, p))
    : await db.transaction((q) => runBatch(q));

  return { accepted, rejected, serverTime };
}
