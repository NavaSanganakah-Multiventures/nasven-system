/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Cross-Module CRM Contact Mesh & Immutable Sync Audit Writer
 * Rule 12 compliant (< 250 lines).
 */

import type { DbQueryResult } from '../../core/adapters/db';
import { splitClientName } from './mobile-sync.logic';
import type { MobileAppName } from './mobile-sync.types';

export type SyncQueryFn = <T = any>(
  text: string,
  params?: unknown[]
) => Promise<DbQueryResult<T>>;

export async function upsertCrmContactFromClient(
  q: SyncQueryFn,
  orgId: string,
  syncId: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!rawName) return null;

  const { firstName, lastName } = splitClientName(rawName);
  const rawPhone =
    typeof payload.phone === 'string' && payload.phone.trim()
      ? payload.phone.trim().slice(0, 30)
      : null;
  const rawEmail =
    typeof payload.email === 'string' && payload.email.trim()
      ? payload.email.trim().slice(0, 255)
      : null;

  const customFields = JSON.stringify({
    mobile_sync_id: syncId,
    source: 'astrology_offline',
    dob: payload.dob ?? null,
    tob: payload.tob ?? null,
    place_name: payload.place_name ?? null,
    lat: payload.lat ?? null,
    lon: payload.lon ?? null,
  });

  const existing = await q<{ id: string }>(
    `SELECT id FROM crm_contacts
      WHERE org_id = $1 AND custom_fields->>'mobile_sync_id' = $2
      LIMIT 1`,
    [orgId, syncId]
  );
  if (existing.rows[0]?.id) {
    await q(
      `UPDATE crm_contacts
          SET first_name = $2,
              last_name = $3,
              phone = COALESCE($4, phone),
              email = COALESCE($5, email),
              custom_fields = COALESCE(custom_fields, '{}'::jsonb) || $6::jsonb,
              updated_at = CURRENT_TIMESTAMP
        WHERE org_id = $1 AND id = $7`,
      [orgId, firstName, lastName, rawPhone, rawEmail, customFields, existing.rows[0].id]
    );
    return existing.rows[0].id;
  }

  const created = await q<{ id: string }>(
    `INSERT INTO crm_contacts
       (org_id, first_name, last_name, phone, email, lead_status, lead_source, custom_fields)
     VALUES ($1, $2, $3, $4, $5, 'QUALIFIED', 'ASTROLOGY_OFFLINE_SYNC', $6::jsonb)
     RETURNING id`,
    [orgId, firstName, lastName, rawPhone, rawEmail, customFields]
  );
  return created.rows[0]?.id ?? null;
}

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
