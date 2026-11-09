/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * Type Definitions for API Keys, Webhooks, Delivery Logs & Payloads
 * Rule 12 compliant: Sub-250 lines modular types file.
 */

export type ApiKeyScope =
  | 'crm:read'
  | 'crm:write'
  | 'books:read'
  | 'books:write'
  | 'desk:read'
  | 'desk:write'
  | 'lms:read'
  | 'lms:write'
  | 'all';

export interface ApiKeyRecord {
  id: string;
  org_id: string;
  name: string;
  key_prefix: string;
  key_hash: string;
  scopes: ApiKeyScope[];
  is_active: boolean;
  last_used_at: string | null;
  expires_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CreateApiKeyInput {
  name: string;
  scopes?: ApiKeyScope[];
  expiresInDays?: number;
}

export interface CreateApiKeyResult {
  apiKey: string;
  record: ApiKeyRecord;
}

export type WebhookEvent =
  | 'invoice.created'
  | 'invoice.paid'
  | 'contact.created'
  | 'deal.won'
  | 'ticket.created'
  | 'ticket.resolved'
  | 'custom.event';

export interface WebhookRecord {
  id: string;
  org_id: string;
  name: string;
  url: string;
  secret: string;
  events: WebhookEvent[];
  is_active: boolean;
  incoming_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateWebhookInput {
  name: string;
  url: string;
  secret?: string;
  events?: WebhookEvent[];
  isActive?: boolean;
}

export interface UpdateWebhookInput {
  name?: string;
  url?: string;
  secret?: string;
  events?: WebhookEvent[];
  isActive?: boolean;
}

export interface WebhookDeliveryLog {
  id: string;
  org_id: string;
  webhook_id: string;
  event: string;
  payload: any;
  response_status: number | null;
  response_body: string | null;
  duration_ms: number | null;
  is_success: boolean;
  /** 1-based attempt number that produced this row (migration 0034). */
  attempt?: number;
  /** Total attempts allowed for this delivery (migration 0034). */
  max_attempts?: number;
  /** Shared id across every attempt of the same envelope (migration 0034). */
  delivery_id?: string | null;
  /** Due time of the next planned attempt; NULL when the delivery is finished. */
  next_retry_at?: string | null;
  created_at: string;
}

export interface WebhookEnvelope<T = any> {
  id: string;
  event: WebhookEvent | string;
  orgId: string;
  timestamp: string;
  data: T;
}

