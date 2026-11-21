/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Requests & Quotes Types (P2) · Rule 12, Rule 16 §1
 */

export const REQUEST_CATEGORIES = ['NEW_FEATURE', 'CHANGE', 'ADDON', 'SUPPORT'] as const;
export const REQUEST_PRIORITIES = ['LOW', 'NORMAL', 'HIGH'] as const;
export const REQUEST_STATUSES = ['OPEN', 'QUOTED', 'ACCEPTED', 'DECLINED', 'IN_PROGRESS', 'DELIVERED'] as const;
export const QUOTE_STATUSES = ['SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as const;

export type RequestCategory = (typeof REQUEST_CATEGORIES)[number];
export type RequestPriority = (typeof REQUEST_PRIORITIES)[number];
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export interface PortalRequestRow {
  id: string; org_id: string; project_id: string | null; requested_by: string | null;
  title: string; description: string | null; category: string; priority: string;
  status: string; created_at: string; updated_at: string;
}
export interface PortalQuoteRow {
  id: string; org_id: string; request_id: string; amount_paise: string | number;
  gst_percent: string | number; valid_until: string | null; terms: string | null;
  status: string; accepted_at: string | null; created_at: string; updated_at: string;
}
export function toPublicRequest(row: PortalRequestRow, quotes: ReturnType<typeof toPublicQuote>[] = []) {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    category: row.category,
    priority: row.priority,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    quotes,
  };
}

export function toPublicQuote(row: PortalQuoteRow) {
  const amountPaise = Number(row.amount_paise) || 0;
  const gstPercent = Number(row.gst_percent) || 0;
  const gstPaise = Math.round((amountPaise * gstPercent) / 100);
  return {
    id: row.id,
    requestId: row.request_id,
    amountPaise,
    gstPercent,
    gstPaise,
    totalPaise: amountPaise + gstPaise,
    currency: 'INR',
    validUntil: row.valid_until,
    terms: row.terms,
    status: row.status,
    acceptedAt: row.accepted_at,
    createdAt: row.created_at,
  };
}
