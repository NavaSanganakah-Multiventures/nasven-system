/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books API reads for cowork connectors: on-demand access token
 * (60s early-refresh skew, one 401 retry with forced refresh), then
 * GET /books/v3/invoices with Zoho-oauthtoken header, following the
 * modules/payments/zoho.client.ts pattern.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { CoworkError } from './cowork.types';
import {
  clearTokenCache,
  getCachedToken,
  getZohoConnection,
  refreshZohoToken,
  setCachedToken,
  upsertZohoConnection,
} from './cowork-connectors';
import type { ZohoTokenBundle } from './cowork-connectors';

const ZOHO_API_BASE = 'https://www.zohoapis.in/books/v3';

/** Per-user refresh lock: concurrent callers share one refresh round-trip. */
const refreshInflight = new Map<string, Promise<ZohoTokenBundle>>();

export async function getZohoAccessToken(
  userId: string,
  forceRefresh = false
): Promise<{ token: string; organizationId: string | null }> {
  const conn = await getZohoConnection(userId);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    throw new CoworkError(409, 'NOT_CONNECTED', 'ज़ोहो बुक्स जुड़ा नहीं है — पहले कनेक्ट करें');
  }
  if (!forceRefresh) {
    const cached = getCachedToken(userId);
    if (cached) return { token: cached, organizationId: conn.external_org_id };
    const expiresAtMs = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
    if (expiresAtMs > Date.now() + 60_000) {
      const token = CryptoEngine.decryptAes256Gcm(conn.access_token_encrypted);
      setCachedToken(userId, token, expiresAtMs);
      return { token, organizationId: conn.external_org_id };
    }
  }
  if (!conn.refresh_token_encrypted) {
    throw new CoworkError(
      409,
      'NOT_CONNECTED',
      'ज़ोहो बुक्स का सत्र समाप्त हो गया है — फिर से कनेक्ट करें'
    );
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
  return { token: refreshed.accessToken, organizationId: conn.external_org_id };
}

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
  const orgId = (organizationId || '').trim();
  if (!/^\d{6,32}$/.test(orgId)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'organization_id अमान्य है');
  }
  const safePage = Math.min(Math.max(Math.floor(page) || 1, 1), 1000);
  for (let attempt = 0; attempt < 2; attempt++) {
    const { token } = await getZohoAccessToken(userId, attempt === 1);
    let res: Response;
    try {
      res = await fetch(
        `${ZOHO_API_BASE}/invoices?organization_id=${encodeURIComponent(orgId)}&per_page=25&page=${safePage}`,
        {
          redirect: 'error',
          headers: { Authorization: `Zoho-oauthtoken ${token}` },
          signal: AbortSignal.timeout(20000),
        }
      );
    } catch {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से संपर्क नहीं हो पाया');
    }
    if (res.status === 401 && attempt === 0) {
      clearTokenCache(userId);
      continue;
    }
    if (!res.ok) {
      throw new CoworkError(
        502,
        'CONNECTOR_UPSTREAM_ERROR',
        `ज़ोहो बुक्स से इनवॉयस नहीं मिले (HTTP ${res.status})`
      );
    }
    const data = (await res.json().catch(() => null)) as {
      invoices?: Array<Record<string, unknown>>;
    } | null;
    return (data?.invoices ?? []).map((inv) => ({
      id: String(inv.invoice_id ?? ''),
      number: String(inv.invoice_number ?? ''),
      customer: String(inv.customer_name ?? ''),
      total: Number(inv.total ?? 0),
      balance: Number(inv.balance ?? 0),
      status: String(inv.status ?? ''),
      date: String(inv.date ?? ''),
    }));
  }
  throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से इनवॉयस नहीं मिले');
}
