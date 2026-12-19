/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books token + typed invoice reads for cowork connectors (on-demand
 * access token, 60s early-refresh skew, one 401 retry with forced
 * refresh), following modules/payments/zoho.client.ts. Module registry
 * lives in cowork-zoho-modules.ts; generic per-module reads/formatters
 * in cowork-zoho-reads.ts. Re-exports keep older import paths working.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { CoworkError } from './cowork.types';
import {
  ZOHO_BOOKS_PROVIDER,
  clearTokenCache,
  getCachedToken,
  getZohoConnection,
  refreshZohoToken,
  setCachedToken,
  upsertZohoConnection,
} from './cowork-connectors';
import type { ZohoTokenBundle } from './cowork-connectors';

export { ZOHO_BOOKS_MODULES, isZohoBooksModule } from './cowork-zoho-modules';
export type { ZohoBooksModule, ZohoBooksModuleConfig } from './cowork-zoho-modules';

export const ZOHO_API_BASE = 'https://www.zohoapis.in/books/v3';

/** Per-user refresh lock: concurrent callers share one refresh round-trip. */
const refreshInflight = new Map<string, Promise<ZohoTokenBundle>>();

export async function getZohoAccessToken(
  userId: string,
  forceRefresh = false
): Promise<{ token: string; organizationId: string | null; connectionId: string }> {
  const conn = await getZohoConnection(userId);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स जुड़ा नहीं है — पहले कनेक्ट करें');
  }
  if (!forceRefresh) {
    const cached = getCachedToken(userId);
    if (cached) return { token: cached, organizationId: conn.external_org_id, connectionId: conn.id };
    const expiresAtMs = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
    if (expiresAtMs > Date.now() + 60_000) {
      const token = CryptoEngine.decryptAes256Gcm(conn.access_token_encrypted);
      setCachedToken(userId, token, expiresAtMs);
      return { token, organizationId: conn.external_org_id, connectionId: conn.id };
    }
  }
  if (!conn.refresh_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स का सत्र समाप्त हो गया है — फिर से कनेक्ट करें');
  }
  let inflight = refreshInflight.get(userId);
  if (!inflight) {
    inflight = (async () => {
      const refreshed = await refreshZohoToken(
        CryptoEngine.decryptAes256Gcm(conn.refresh_token_encrypted as string)
      );
      await upsertZohoConnection(userId, refreshed);
      setCachedToken(userId, refreshed.accessToken, refreshed.expiresAt.getTime());
      return refreshed;
    })();
    refreshInflight.set(userId, inflight);
    const cleanup = () => {
      if (refreshInflight.get(userId) === inflight) refreshInflight.delete(userId);
    };
    inflight.then(cleanup, cleanup);
  }
  const refreshed = await inflight;
  return { token: refreshed.accessToken, organizationId: conn.external_org_id, connectionId: conn.id };
}

export function assertZohoOrgId(organizationId: string): string {
  const orgId = (organizationId || '').trim();
  if (!/^\d{6,32}$/.test(orgId)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'organization_id अमान्य है');
  }
  return orgId;
}

const lastSavedZohoOrgByConnection = new Map<string, string>();

/** Persist the org id on the connected row so later mentions need not resend it. */
export async function saveZohoOrgId(
  userId: string,
  organizationId: string,
  connectionId?: string
): Promise<boolean> {
  const orgId = (organizationId || '').trim();
  if (!/^\d{6,32}$/.test(orgId)) return false;
  const connId = connectionId || (await getZohoConnection(userId).catch(() => null))?.id;
  if (!connId) return false;
  if (lastSavedZohoOrgByConnection.get(connId) === orgId) return true;
  const result = await db.query<{ id: string }>(
    `UPDATE cowork_connections
        SET external_org_id = $3, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1 AND provider = $2 AND id = $4 AND status = 'connected'
      RETURNING id`,
    [userId, ZOHO_BOOKS_PROVIDER, orgId, connId]
  );
  if (result.rows.length) lastSavedZohoOrgByConnection.set(connId, orgId);
  return result.rows.length > 0;
}

/** One Zoho Books GET with the shared token + single 401 retry. */
export async function zohoBooksGetJson(
  userId: string,
  path: string
): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { token, connectionId } = await getZohoAccessToken(userId, attempt === 1);
    let res: Response;
    try {
      res = await fetch(`${ZOHO_API_BASE}/${path}`, {
        redirect: 'error',
        headers: { Authorization: `Zoho-oauthtoken ${token}` },
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से संपर्क नहीं हो पाया');
    }
    if (res.status === 401 && attempt === 0) {
      clearTokenCache(userId);
      continue;
    }
    if (!res.ok) {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `ज़ोहो बुक्स से डेटा नहीं मिला (HTTP ${res.status})`);
    }
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data) {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स का उत्तर खाली है');
    }
    const orgMatch = path.match(/[?&]organization_id=([^&]+)/);
    if (orgMatch) {
      void saveZohoOrgId(userId, decodeURIComponent(orgMatch[1]), connectionId).catch(() => undefined);
    }
    return data;
  }
  throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से डेटा नहीं मिला');
}

export function pickArray(data: Record<string, unknown>, keys: string[]): Array<Record<string, unknown>> {
  for (const key of keys) {
    const value = data[key];
    if (Array.isArray(value)) return value as Array<Record<string, unknown>>;
  }
  for (const value of Object.values(data)) {
    if (Array.isArray(value)) return value as Array<Record<string, unknown>>;
  }
  return [];
}

export function pickRecord(data: Record<string, unknown>, keys: string[]): Record<string, unknown> | null {
  for (const key of keys) {
    const value = data[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  }
  return null;
}

/* ---------------- Typed invoices (existing callers) ---------------- */

export interface ZohoInvoiceSummary {
  id: string;
  number: string;
  customer: string;
  total: number;
  balance: number;
  status: string;
  date: string;
}

export async function listZohoInvoices(
  userId: string,
  organizationId: string,
  page = 1
): Promise<ZohoInvoiceSummary[]> {
  const orgId = assertZohoOrgId(organizationId);
  const safePage = Math.min(Math.max(Math.floor(page) || 1, 1), 1000);
  const data = await zohoBooksGetJson(
    userId,
    `invoices?organization_id=${encodeURIComponent(orgId)}&per_page=25&page=${safePage}`
  );
  return pickArray(data, ['invoices']).map((inv) => ({
    id: String(inv.invoice_id ?? ''),
    number: String(inv.invoice_number ?? ''),
    customer: String(inv.customer_name ?? ''),
    total: Number(inv.total ?? 0),
    balance: Number(inv.balance ?? 0),
    status: String(inv.status ?? ''),
    date: String(inv.date ?? ''),
  }));
}

export interface ZohoInvoiceDocument {
  title: string;
  body: string;
  sourceRef: string;
}

/** Fetches one invoice and formats it as a plain-text knowledge document. */
export async function getZohoInvoiceDocument(
  userId: string,
  organizationId: string,
  invoiceId: string
): Promise<ZohoInvoiceDocument> {
  const orgId = assertZohoOrgId(organizationId);
  const invId = (invoiceId || '').trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(invId)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'invoice_id अमान्य है');
  }
  const data = await zohoBooksGetJson(
    userId,
    `invoices/${encodeURIComponent(invId)}?organization_id=${encodeURIComponent(orgId)}`
  );
  const inv = pickRecord(data, ['invoice']);
  if (!inv) {
    throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से इनवॉयस विवरण खाली है');
  }
  const lines = Array.isArray(inv.line_items) ? (inv.line_items as Array<Record<string, unknown>>) : [];
  const body = [
    `इनवॉयस: ${inv.invoice_number ?? invId}`,
    `ग्राहक: ${inv.customer_name ?? ''}`,
    `दिनांक: ${inv.date ?? ''}`,
    `स्थिति: ${inv.status ?? ''}`,
    `कुल: ${inv.total ?? ''} ${inv.currency_code ?? ''}`,
    `शेष: ${inv.balance ?? ''}`,
    ...lines.map(
      (l) => `- ${l.name ?? l.item_id ?? 'मद'}: ${l.quantity ?? 1} × ${l.rate ?? 0} = ${l.item_total ?? 0}`
    ),
  ].join('\n');
  return {
    title: `ज़ोहो इनवॉयस ${String(inv.invoice_number ?? invId)}`,
    body: body.slice(0, 100000),
    sourceRef: `zoho_books:${orgId}:${invId}`.slice(0, 500),
  };
}
