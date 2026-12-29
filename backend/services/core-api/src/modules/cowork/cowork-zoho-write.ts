/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books WRITE + binary reads for Cowork (split out of cowork-zoho.ts
 * for the Rule 12 size limit): JSON writes with one 401 retry, PDF/binary
 * downloads (invoice/bill PDFs), and the approval-gated invoice status
 * action. Write callers MUST go through cowork-approvals (user Allow/Deny)
 * — nothing here executes silently from chat or scheduler paths.
 */

import { CoworkError } from './cowork.types';
import type { ZohoAccess } from './cowork-zoho-token';
import {
  assertZohoOrgId,
  getZohoAccessToken,
  saveZohoOrgId,
  ZOHO_API_BASE,
} from './cowork-zoho';

const RECORD_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function zohoErrorDetail(data: unknown): string {
  if (data && typeof data === 'object') {
    const msg = (data as Record<string, unknown>).message;
    if (typeof msg === 'string' && msg.trim()) return msg.trim().slice(0, 200);
  }
  return '';
}

function rememberOrgFromPath(userId: string, path: string, connectionId?: string): void {
  const orgMatch = path.match(/[?&]organization_id=([^&]+)/);
  if (orgMatch) {
    void saveZohoOrgId(userId, decodeURIComponent(orgMatch[1]), connectionId).catch(() => undefined);
  }
}

/** One Zoho Books JSON write (POST/PUT) with shared token + single 401 retry. */
export async function zohoBooksWriteJson(
  userId: string,
  method: 'POST' | 'PUT',
  path: string,
  body?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  let retry: ZohoAccess | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const access = await getZohoAccessToken(userId, retry);
    const { token, connectionId } = access;
    let res: Response;
    try {
      res = await fetch(`${ZOHO_API_BASE}/${path}`, {
        method,
        redirect: 'error',
        headers: {
          Authorization: `Zoho-oauthtoken ${token}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से संपर्क नहीं हो पाया');
    }
    if (res.status === 401) {
      if (attempt === 0) { retry = access; continue; }
      throw new CoworkError(409, 'ZOHO_RECONNECT_REQUIRED', 'ज़ोहो बुक्स ने नया टोकन अस्वीकार किया — Connectors से रीकनेक्ट करें');
    }
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      const detail = zohoErrorDetail(data) || `HTTP ${res.status}`;
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `ज़ोहो बुक्स ने अनुरोध अस्वीकार किया: ${detail}`);
    }
    rememberOrgFromPath(userId, path, connectionId);
    return data ?? {};
  }
  throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से कार्य पूरा नहीं हो पाया');
}

/** One Zoho Books binary GET (e.g. invoice PDF via accept=pdf). */
export async function zohoBooksGetBinary(
  userId: string,
  path: string
): Promise<{ bytes: Uint8Array; contentType: string }> {
  let retry: ZohoAccess | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const access = await getZohoAccessToken(userId, retry);
    const { token, connectionId } = access;
    let res: Response;
    try {
      res = await fetch(`${ZOHO_API_BASE}/${path}`, {
        redirect: 'error',
        headers: { Authorization: `Zoho-oauthtoken ${token}` },
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से संपर्क नहीं हो पाया');
    }
    if (res.status === 401) {
      if (attempt === 0) { retry = access; continue; }
      throw new CoworkError(409, 'ZOHO_RECONNECT_REQUIRED', 'ज़ोहो बुक्स ने नया टोकन अस्वीकार किया — Connectors से रीकनेक्ट करें');
    }
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      const detail = zohoErrorDetail(data) || `HTTP ${res.status}`;
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `ज़ोहो बुक्स PDF नहीं दे पाया: ${detail}`);
    }
    rememberOrgFromPath(userId, path, connectionId);
    return {
      bytes: new Uint8Array(await res.arrayBuffer()),
      contentType: res.headers.get('content-type') || 'application/pdf',
    };
  }
  throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स PDF नहीं दे पाया');
}

function assertRecordId(id: string, label: string): string {
  const clean = (id || '').trim();
  if (!RECORD_ID_RE.test(clean)) {
    throw new CoworkError(400, 'INVALID_INPUT', `${label} आईडी अमान्य है`);
  }
  return clean;
}

/** Invoice status transitions Zoho Books exposes as POST /status/{status}. */
export const INVOICE_STATUS_ACTIONS = ['sent', 'void', 'draft', 'cancel'] as const;
export type InvoiceStatusAction = (typeof INVOICE_STATUS_ACTIONS)[number];

export function isInvoiceStatusAction(value: unknown): value is InvoiceStatusAction {
  return typeof value === 'string' && (INVOICE_STATUS_ACTIONS as readonly string[]).includes(value);
}

export async function updateZohoInvoiceStatus(
  userId: string,
  organizationId: string,
  invoiceId: string,
  status: InvoiceStatusAction
): Promise<Record<string, unknown>> {
  const orgId = assertZohoOrgId(organizationId);
  const invId = assertRecordId(invoiceId, 'invoice');
  return zohoBooksWriteJson(
    userId,
    'POST',
    `invoices/${encodeURIComponent(invId)}/status/${status}?organization_id=${encodeURIComponent(orgId)}`
  );
}

export async function getZohoInvoicePdf(
  userId: string,
  organizationId: string,
  invoiceId: string
): Promise<{ bytes: Uint8Array; contentType: string }> {
  const orgId = assertZohoOrgId(organizationId);
  const invId = assertRecordId(invoiceId, 'invoice');
  return zohoBooksGetBinary(
    userId,
    `invoices/${encodeURIComponent(invId)}?organization_id=${encodeURIComponent(orgId)}&accept=pdf`
  );
}

export async function getZohoBillPdf(
  userId: string,
  organizationId: string,
  billId: string
): Promise<{ bytes: Uint8Array; contentType: string }> {
  const orgId = assertZohoOrgId(organizationId);
  const bill = assertRecordId(billId, 'bill');
  return zohoBooksGetBinary(
    userId,
    `bills/${encodeURIComponent(bill)}?organization_id=${encodeURIComponent(orgId)}&accept=pdf`
  );
}
