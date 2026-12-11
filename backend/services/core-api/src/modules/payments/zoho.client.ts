/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Payments (India Edition) REST client & signature helpers.
 * Rule 18 compliant: uses only `fetch`, Web Crypto and `core/config/env.ts`.
 */

import { env } from '../../core/config/env';
import { hmacSha256Hex, signaturesMatch } from './payment-crypto';

const ZOHO_ACCOUNTS_TOKEN_URL = 'https://accounts.zoho.in/oauth/v2/token';
const ZOHO_PAYMENTS_API_BASE = 'https://payments.zoho.in/api/v1';
const REQUEST_TIMEOUT_MS = 15_000;

let cachedToken: { token: string; expiresAtMs: number } | null = null;

export class ZohoPaymentsError extends Error {
  public readonly status: number;
  public readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Zoho Payments request failed with status ${status}`);
    this.name = 'ZohoPaymentsError';
    this.status = status;
    this.body = body;
  }
}

export function zohoConfigured(): boolean {
  return Boolean(
    env.ZOHO_PAYMENTS_ACCOUNT_ID &&
      env.ZOHO_PAYMENTS_API_KEY &&
      env.ZOHO_PAYMENTS_CLIENT_ID &&
      env.ZOHO_PAYMENTS_CLIENT_SECRET &&
      env.ZOHO_PAYMENTS_REFRESH_TOKEN
  );
}

async function getAccessToken(): Promise<string> {
  if (!zohoConfigured()) {
    throw new ZohoPaymentsError(503, { message: 'Zoho Payments is not configured' });
  }
  if (cachedToken && Date.now() < cachedToken.expiresAtMs - 60_000) {
    return cachedToken.token;
  }

  const form = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: env.ZOHO_PAYMENTS_CLIENT_ID,
    client_secret: env.ZOHO_PAYMENTS_CLIENT_SECRET,
    refresh_token: env.ZOHO_PAYMENTS_REFRESH_TOKEN,
  });

  const res = await fetch(ZOHO_ACCOUNTS_TOKEN_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const payload = (await res.json().catch(() => null)) as
    | { access_token?: string; expires_in?: number; error?: string }
    | null;

  if (!res.ok || !payload?.access_token) {
    throw new ZohoPaymentsError(res.status || 502, payload ?? { message: 'OAuth refresh failed' });
  }

  const ttlMs = Math.max(300, Number(payload.expires_in ?? 3600)) * 1000;
  cachedToken = { token: payload.access_token, expiresAtMs: Date.now() + ttlMs };
  return payload.access_token;
}

async function zohoRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  const sep = path.includes('?') ? '&' : '?';
  const url = `${ZOHO_PAYMENTS_API_BASE}${path}${sep}account_id=${encodeURIComponent(env.ZOHO_PAYMENTS_ACCOUNT_ID)}`;

  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text.slice(0, 500) };
    }
  }
  if (!response.ok) {
    if (response.status === 401) cachedToken = null;
    throw new ZohoPaymentsError(response.status, payload);
  }
  return payload as T;
}

export interface CreateZohoSessionParams {
  amountPaise: number;
  currency?: string;
  description: string;
  referenceNumber: string;
  metaData?: Array<{ key: string; value: string }>;
}

export const zohoPayments = {
  async createPaymentSession(params: CreateZohoSessionParams): Promise<{ paymentSessionId: string }> {
    const res = await zohoRequest<Record<string, any>>('/paymentsessions', {
      method: 'POST',
      body: JSON.stringify({
        amount: (params.amountPaise / 100).toFixed(2),
        currency: params.currency || 'INR',
        description: params.description.slice(0, 200),
        reference_number: params.referenceNumber,
        meta_data: params.metaData ?? [],
      }),
    });

    const sessionId =
      res?.payments_session?.payments_session_id ||
      res?.payment_session?.payment_session_id ||
      res?.payments_session_id ||
      res?.payment_session_id ||
      '';

    if (!sessionId) {
      throw new ZohoPaymentsError(502, { message: 'Zoho did not return payment_session_id', raw: res });
    }
    return { paymentSessionId: String(sessionId) };
  },

  fetchPayment(paymentId: string): Promise<Record<string, any>> {
    return zohoRequest(`/payments/${encodeURIComponent(paymentId)}`);
  },
};

export async function verifyZohoCallbackSignature(
  paymentId: string,
  paymentSessionId: string,
  signature: string
): Promise<boolean> {
  if (!env.ZOHO_PAYMENTS_SIGNING_KEY) return false;
  const expected = await hmacSha256Hex(
    env.ZOHO_PAYMENTS_SIGNING_KEY,
    `${paymentId}|${paymentSessionId}`
  );
  return signaturesMatch(expected, signature);
}

export async function verifyZohoWebhookHeader(
  rawBody: string,
  headerValue: string | undefined
): Promise<boolean> {
  if (!env.ZOHO_PAYMENTS_WEBHOOK_SECRET || !headerValue) return false;
  let timestamp = '';
  let provided = '';
  for (const part of headerValue.split(',')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k === 't') timestamp = v;
    if (k === 'v') provided = v;
  }
  if (!timestamp || !provided) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || tsNum <= 0) return false;
  const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
  if (Math.abs(Date.now() - tsMs) > 300_000) return false;
  const expected = await hmacSha256Hex(
    env.ZOHO_PAYMENTS_WEBHOOK_SECRET,
    `${timestamp}.${rawBody}`
  );
  return signaturesMatch(expected, provided);
}
