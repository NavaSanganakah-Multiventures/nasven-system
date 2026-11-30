/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Deterministic Validation, Conflict Decision & Wire Mapping Helpers
 * Pure logic (zero DB/HTTP), unit-tested independently. Rule 12 (< 250 lines).
 */

import {
  ALLOWED_MOBILE_APPS,
  ALLOWED_SYNC_TABLES,
  MAX_PAYLOAD_BYTES,
  UUID_RE,
  type MobileAppName,
  type MobileSyncRecordRow,
  type NormalizedSyncEnvelope,
  type WireSyncEnvelope,
} from './mobile-sync.types';

export type PushDecision =
  | {
      kind: 'UPSERT';
      auditAction: 'PUSH_ACCEPTED' | 'DELETE_PROPAGATED';
      outcome: string;
      syncStatus: 'SYNCED';
      bumpServerClock: boolean;
    }
  | {
      kind: 'KEEP_DELETED';
      auditAction: 'DELETE_PROPAGATED';
      outcome: string;
      bumpServerClock: boolean;
    }
  | {
      kind: 'RETAIN_SERVER';
      auditAction: 'PUSH_ACCEPTED';
      outcome: string;
    }
  | {
      kind: 'REJECT_CONFLICT';
      auditAction: 'CONFLICT_FLAGGED';
      outcome: string;
    };

export function normalizeAppName(raw?: string | null): MobileAppName | null {
  const clean = (raw || 'astrology_offline').trim();
  return (ALLOWED_MOBILE_APPS as readonly string[]).includes(clean)
    ? (clean as MobileAppName)
    : null;
}

export function parseIsoTimestamp(raw: unknown): { iso: string; ms: number } | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  return { iso: new Date(ms).toISOString(), ms };
}

export function validateIncomingEnvelope(
  raw: unknown,
  expectedOrgId: string
): { ok: true; value: NormalizedSyncEnvelope } | { ok: false; id?: string; reason: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'ENVELOPE_NOT_OBJECT' };
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  if (!UUID_RE.test(id)) {
    return { ok: false, id: id || undefined, reason: 'INVALID_UUID' };
  }

  const table = typeof obj.table === 'string' ? obj.table.trim() : '';
  if (!(ALLOWED_SYNC_TABLES as readonly string[]).includes(table)) {
    return { ok: false, id, reason: 'UNSUPPORTED_TABLE' };
  }

  const orgId = typeof obj.org_id === 'string' ? obj.org_id.trim() : '';
  if (orgId.toLowerCase() !== expectedOrgId.toLowerCase()) {
    return { ok: false, id, reason: 'ORG_MISMATCH' };
  }

  const created = parseIsoTimestamp(obj.created_at);
  const updated = parseIsoTimestamp(obj.updated_at);
  if (!created || !updated) {
    return { ok: false, id, reason: 'INVALID_TIMESTAMP' };
  }

  const payload = obj.payload;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, id, reason: 'INVALID_PAYLOAD' };
  }
  if (JSON.stringify(payload).length > MAX_PAYLOAD_BYTES) {
    return { ok: false, id, reason: 'PAYLOAD_TOO_LARGE' };
  }

  const isDeleted = obj.is_deleted === true || Number(obj.is_deleted) === 1;
  return {
    ok: true,
    value: {
      id: id.toLowerCase(),
      table,
      orgId: expectedOrgId,
      createdAtIso: created.iso,
      updatedAtIso: updated.iso,
      updatedAtMs: updated.ms,
      isDeleted,
      payload: payload as Record<string, unknown>,
    },
  };
}

export function isMoneyBearingEnvelope(
  table: string,
  payload: Record<string, unknown>
): boolean {
  if (table === 'books_invoices') return true;
  if (table === 'consultations') {
    return Number(payload.fee_paise ?? 0) > 0;
  }
  return false;
}

function normMoney(raw: unknown): string {
  if (raw == null || raw === false) return '0';
  if (typeof raw === 'number') return Number.isFinite(raw) ? String(raw) : 'INVALID_NUM';
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/,/g, '').trim();
    if (!cleaned) return '0';
    const num = Number(cleaned);
    return Number.isFinite(num) ? String(num) : `STR:${raw.trim()}`;
  }
  return `RAW:${JSON.stringify(raw) ?? String(raw)}`;
}

function moneyFingerprint(table: string, payload: Record<string, unknown>): string {
  if (table === 'books_invoices') {
    return [
      normMoney(payload.total_amount),
      normMoney(payload.tax_amount),
      normMoney(payload.paid_amount),
      JSON.stringify(payload.line_items ?? []),
    ].join('|');
  }
  return normMoney(payload.fee_paise);
}

export function decidePushAction(
  existing: Pick<
    MobileSyncRecordRow,
    'is_deleted' | 'client_updated_at' | 'payload' | 'device_id'
  > | null,
  incoming: NormalizedSyncEnvelope,
  incomingDeviceId?: string | null
): PushDecision {
  if (!existing) {
    return {
      kind: 'UPSERT',
      auditAction: incoming.isDeleted ? 'DELETE_PROPAGATED' : 'PUSH_ACCEPTED',
      outcome: incoming.isDeleted ? 'TOMBSTONE_CREATED' : 'INSERTED',
      syncStatus: 'SYNCED',
      bumpServerClock: true,
    };
  }

  // Rule 17 §4.3: a delete propagates permanently; a late edit cannot resurrect it.
  if (existing.is_deleted) {
    return {
      kind: 'KEEP_DELETED',
      auditAction: 'DELETE_PROPAGATED',
      outcome: incoming.isDeleted ? 'DELETE_IDEMPOTENT' : 'RESURRECTION_BLOCKED',
      bumpServerClock: !incoming.isDeleted,
    };
  }

  if (incoming.isDeleted) {
    return {
      kind: 'UPSERT',
      auditAction: 'DELETE_PROPAGATED',
      outcome: 'DELETED_BY_CLIENT',
      syncStatus: 'SYNCED',
      bumpServerClock: true,
    };
  }

  const existingMs = Date.parse(String(existing.client_updated_at));
  if (!Number.isFinite(existingMs)) {
    return {
      kind: 'REJECT_CONFLICT',
      auditAction: 'CONFLICT_FLAGGED',
      outcome: 'INVALID_EXISTING_TIMESTAMP',
    };
  }

  const incomingMoney = isMoneyBearingEnvelope(incoming.table, incoming.payload);
  const existingMoney = isMoneyBearingEnvelope(incoming.table, existing.payload || {});
  const amountChanged =
    moneyFingerprint(incoming.table, existing.payload || {}) !==
    moneyFingerprint(incoming.table, incoming.payload);
  const sameDevice =
    Boolean(incomingDeviceId) &&
    Boolean(existing.device_id) &&
    incomingDeviceId === existing.device_id;

  if (incomingMoney || existingMoney) {
    if (incoming.updatedAtMs < existingMs || (amountChanged && !sameDevice)) {
      return {
        kind: 'REJECT_CONFLICT',
        auditAction: 'CONFLICT_FLAGGED',
        outcome: 'MONEY_COLLISION_MANUAL_REVIEW',
      };
    }
  }

  if (incoming.updatedAtMs >= existingMs) {
    return {
      kind: 'UPSERT',
      auditAction: 'PUSH_ACCEPTED',
      outcome: incoming.updatedAtMs === existingMs ? 'IDEMPOTENT_REPLAY' : 'LWW_CLIENT_WINS',
      syncStatus: 'SYNCED',
      bumpServerClock: incoming.updatedAtMs > existingMs,
    };
  }

  return {
    kind: 'RETAIN_SERVER',
    auditAction: 'PUSH_ACCEPTED',
    outcome: 'LWW_SERVER_NEWER_RETAINED',
  };
}

export function splitClientName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Unknown Jataka', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0].slice(0, 100), lastName: '' };
  const lastName = parts.pop()!.slice(0, 100);
  return { firstName: parts.join(' ').slice(0, 100), lastName };
}

export function toWireEnvelope(row: MobileSyncRecordRow): WireSyncEnvelope {
  return {
    id: row.id,
    table: row.table_name,
    org_id: row.org_id,
    created_at: new Date(row.client_created_at).toISOString(),
    updated_at: new Date(row.client_updated_at).toISOString(),
    sync_status: row.sync_status,
    is_deleted: row.is_deleted ? 1 : 0,
    payload: row.payload || {},
  };
}
