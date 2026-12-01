/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Sovereign Offline Mobile Delta Sync — Types & Validators
 * Rule 12 compliant (< 250 lines).
 */

// Phase D1: the legacy non-Vedic `crm_offline` / `books_offline` sync targets
// were retired. Only the Vedic astrology app may sync.
export const ALLOWED_MOBILE_APPS = ['astrology_offline'] as const;

export type MobileAppName = (typeof ALLOWED_MOBILE_APPS)[number];

// Retired CRM/Books tables (`crm_contacts`, `crm_deals`, `books_invoices`) are
// intentionally absent: their envelopes are rejected as `UNSUPPORTED_TABLE`.
export const ALLOWED_SYNC_TABLES = [
  'clients',
  'consultations',
  'reminders',
  'astrologer_profile',
] as const;

export const MAX_PUSH_BATCH = 100;
export const MAX_PULL_LIMIT = 200;
export const MAX_PAYLOAD_BYTES = 65_536;

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WireSyncEnvelope {
  id: string;
  table: string;
  org_id: string;
  created_at: string;
  updated_at: string;
  sync_status?: 'PENDING' | 'SYNCED' | 'CONFLICT';
  is_deleted?: boolean | number;
  payload: Record<string, unknown>;
}

export interface NormalizedSyncEnvelope {
  id: string;
  table: string;
  orgId: string;
  createdAtIso: string;
  updatedAtIso: string;
  updatedAtMs: number;
  isDeleted: boolean;
  payload: Record<string, unknown>;
}

export interface MobileSyncRecordRow {
  org_id: string;
  app_name: string;
  table_name: string;
  id: string;
  owner_user_id: string | null;
  device_id: string | null;
  payload: Record<string, unknown>;
  sync_status: 'PENDING' | 'SYNCED' | 'CONFLICT';
  is_deleted: boolean;
  client_created_at: string | Date;
  client_updated_at: string | Date;
  /** @deprecated Legacy nullable column, unused since Phase D1; dropped in D4. */
  crm_contact_id: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface SyncAuditRow {
  id: string;
  org_id: string;
  table_name: string;
  record_id: string;
  action: string;
  outcome: string;
  device_id: string | null;
  client_updated_at: string | Date | null;
  server_updated_at: string | Date | null;
  details: Record<string, unknown>;
  created_at: string | Date;
}

export interface SyncPushResult {
  accepted: string[];
  rejected: string[];
  serverTime: string;
}

export interface SyncPullResult {
  changes: WireSyncEnvelope[];
  serverTime: string;
}

export class MobileSyncError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: 400 | 401 | 403 | 404 | 409 | 500 = 400
  ) {
    super(message);
    this.name = 'MobileSyncError';
  }
}
