/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal event bus — shared types
 */

export interface EnqueueEventInput {
  orgId: string;
  eventType: string;
  entityType?: string;
  entityId?: string;
  payload?: Record<string, unknown>;
}

export interface OutboxEvent {
  id: string;
  org_id: string;
  event_type: string;
  entity_type: string | null;
  entity_id: string | null;
  payload: Record<string, unknown>;
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' | 'DEAD';
  attempts: number;
  max_attempts: number;
}
