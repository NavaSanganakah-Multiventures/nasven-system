/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Requests, Quotes, Payments & Activity API Client
 * Rule 12 (< 250 lines), Rule 16
 */

const BASE_URL = '/api/v1';

function authHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export interface ClientQuote {
  id: string;
  requestId: string;
  amountPaise: number;
  gstPercent: number;
  gstPaise: number;
  totalPaise: number;
  currency: string;
  validUntil: string | null;
  terms: string | null;
  status: 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
  acceptedAt: string | null;
  createdAt: string;
}

export interface ClientRequest {
  id: string;
  projectId: string | null;
  title: string;
  description: string | null;
  category: 'NEW_FEATURE' | 'CHANGE' | 'ADDON' | 'SUPPORT';
  priority: 'LOW' | 'NORMAL' | 'HIGH';
  status: 'OPEN' | 'QUOTED' | 'ACCEPTED' | 'DECLINED' | 'IN_PROGRESS' | 'DELIVERED';
  createdAt: string;
  updatedAt: string;
  quotes: ClientQuote[];
}

export interface ClientPayment {
  id: string;
  orgId: string;
  quoteId: string;
  requestId: string | null;
  amountPaise: number;
  gstPaise: number;
  totalPaise: number;
  currency: string;
  paymentMethod: string;
  paymentReference: string | null;
  status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED' | 'REFUNDED';
  receiptNumber: string | null;
  notes: string | null;
  rejectionReason: string | null;
  paidAt: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  action: string;
  sentence: string;
  actorCategory: 'CLIENT' | 'NASVEN' | 'SYSTEM';
  timestamp: string;
  target?: string;
}

export interface ActivitySummary {
  projectsCount: number;
  tasksCount: number;
  tasksCompletedCount: number;
  overallProgressPercent: number;
  openRequestsCount: number;
  quotesAwaitingAcceptance: number;
  paymentsCount: number;
}

export const PortalRequestsApi = {
  async listRequests(token: string): Promise<ClientRequest[]> {
    const res = await fetch(`${BASE_URL}/portal/requests`, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async createRequest(
    token: string,
    data: { title: string; description?: string; category: string; priority: string; projectId?: string }
  ): Promise<{ ok: boolean; data?: ClientRequest; error?: string }> {
    const res = await fetch(`${BASE_URL}/portal/requests`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => null);
    return res.ok ? { ok: true, data: json?.data } : { ok: false, error: json?.error?.message || json?.error || 'Failed to submit request' };
  },

  async acceptQuote(token: string, requestId: string, quoteId: string): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`${BASE_URL}/portal/requests/${requestId}/quotes/${quoteId}/accept`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok ? { ok: true } : { ok: false, error: json?.error?.message || json?.error || 'Failed to accept quote' };
  },

  async listPayments(token: string): Promise<ClientPayment[]> {
    const res = await fetch(`${BASE_URL}/portal/payments`, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async submitPayment(
    token: string,
    quoteId: string,
    data: { paymentMethod: string; paymentReference?: string; notes?: string }
  ): Promise<{ ok: boolean; data?: ClientPayment; error?: string }> {
    const res = await fetch(`${BASE_URL}/portal/quotes/${quoteId}/pay`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => null);
    return res.ok ? { ok: true, data: json?.data } : { ok: false, error: json?.error?.message || json?.error || 'Failed to submit payment' };
  },

  async getActivity(token: string): Promise<ActivityItem[]> {
    const res = await fetch(`${BASE_URL}/portal/activity`, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async getActivitySummary(token: string): Promise<ActivitySummary | null> {
    const res = await fetch(`${BASE_URL}/portal/activity/summary`, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && json?.data ? json.data : null;
  },
};
