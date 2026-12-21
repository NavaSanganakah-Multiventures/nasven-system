/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Razorpay REST client — plans, orders, subscriptions.
 *
 * Rule 18: uses only `fetch` and reads credentials from core/config/env.ts, so
 * the same file runs on the VPS (Node) and on Cloudflare Workers unchanged.
 * No plan id, amount or price lives here; callers pass what the database holds.
 */

import { env } from '../../core/config/env';
import { requireRazorpayId } from './payment-ids';

const API_BASE = 'https://api.razorpay.com/v1';
const REQUEST_TIMEOUT_MS = 15_000;
/** Razorpay rejects a receipt longer than 40 characters. */
export const RECEIPT_MAX_LENGTH = 40;

export interface RazorpayPlanInput {
  name: string;
  amountPaise: number;
  currency?: string;
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  interval: number;
  description?: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderInput {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpaySubscriptionInput {
  planId: string;
  totalCount: number;
  notes?: Record<string, string>;
}

export interface RazorpayPlanEntity {
  id: string;
  item?: { name?: string; amount?: number; currency?: string; description?: string };
  period?: string;
  interval?: number;
  notes?: Record<string, string>;
}

/**
 * The gateway's own reason (`error.description`, `error.message`, `message`) —
 * Razorpay returns it as plain text and it never contains credentials, so it
 * is safe to surface to API clients and logs. Without it every failure reads
 * only "request failed with status 400" and the real cause is invisible.
 */
export function razorpayErrorDescription(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const candidate = body as {
    error?: { description?: unknown; message?: unknown };
    message?: unknown;
  };
  const raw = candidate.error?.description ?? candidate.error?.message ?? candidate.message;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  return raw.replace(/\s+/g, ' ').trim().slice(0, 200);
}

export class RazorpayError extends Error {
  public readonly status: number;
  public readonly body: unknown;
  /** Gateway-provided reason when the response carried one, else null. */
  public readonly description: string | null;

  constructor(status: number, body: unknown) {
    const reason = razorpayErrorDescription(body);
    super(`Razorpay request failed with status ${status}${reason ? `: ${reason}` : ''}`);
    this.name = 'RazorpayError';
    this.status = status;
    this.body = body;
    this.description = reason;
  }
}

/** Two separate Razorpay accounts: the platform and the astrology business. */
export type RazorpayAccount = 'platform' | 'astrology';

function credentials(account: RazorpayAccount = 'platform'): { keyId: string; keySecret: string } {
  if (account === 'astrology') {
    return { keyId: env.ASTROLOGY_RAZORPAY_KEY_ID, keySecret: env.ASTROLOGY_RAZORPAY_KEY_SECRET };
  }
  return { keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET };
}

/** Key id for the account — returned to checkout clients. */
export function razorpayKeyId(account: RazorpayAccount = 'platform'): string {
  return credentials(account).keyId;
}

/** Key secret for the account — used to verify checkout signatures. */
export function razorpayKeySecret(account: RazorpayAccount = 'platform'): string {
  return credentials(account).keySecret;
}

/** Webhook signing secret for the account. */
export function razorpayWebhookSecret(account: RazorpayAccount = 'platform'): string {
  return account === 'astrology'
    ? env.ASTROLOGY_RAZORPAY_WEBHOOK_SECRET
    : env.RAZORPAY_WEBHOOK_SECRET;
}

export function razorpayConfigured(account: RazorpayAccount = 'platform'): boolean {
  const { keyId, keySecret } = credentials(account);
  return Boolean(keyId && keySecret);
}

function authHeader(account: RazorpayAccount = 'platform'): string {
  const { keyId, keySecret } = credentials(account);
  return `Basic ${btoa(`${keyId}:${keySecret}`)}`;
}

async function request<T>(path: string, init: RequestInit = {}, account: RazorpayAccount = 'platform'): Promise<T> {
  if (!razorpayConfigured(account)) {
    throw new RazorpayError(503, { message: `Razorpay keys are not configured (${account})` });
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      Authorization: authHeader(account),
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
      // A gateway error page (HTML, Cloudflare challenge) is not JSON.
      payload = { message: text.slice(0, 500) };
    }
  }

  if (!response.ok) {
    throw new RazorpayError(response.status, payload);
  }

  return payload as T;
}

export const razorpay = {
  createPlan(input: RazorpayPlanInput, account: RazorpayAccount = 'platform'): Promise<RazorpayPlanEntity> {
    return request<RazorpayPlanEntity>('/plans', {
      method: 'POST',
      body: JSON.stringify({
        period: input.period,
        interval: input.interval,
        item: {
          name: input.name,
          amount: input.amountPaise,
          currency: input.currency ?? 'INR',
          description: input.description ?? input.name,
        },
        notes: input.notes ?? {},
      }),
    }, account);
  },

  /** Every plan on the account, walking Razorpay's 100-per-page window. */
  async listPlans(maxPages = 20, account: RazorpayAccount = 'platform'): Promise<RazorpayPlanEntity[]> {
    const collected: RazorpayPlanEntity[] = [];
    for (let page = 0; page < maxPages; page += 1) {
      const data = await request<{ items?: RazorpayPlanEntity[] }>(
        `/plans?count=100&skip=${page * 100}`,
        {},
        account
      );
      const items = data.items ?? [];
      collected.push(...items);
      if (items.length < 100) break;
    }
    return collected;
  },

  createOrder(
    input: RazorpayOrderInput,
    account: RazorpayAccount = 'platform'
  ): Promise<{ id: string; status: string; amount: number }> {
    if (input.receipt.length > RECEIPT_MAX_LENGTH) {
      // Caller error, not a gateway failure — do not disguise it as one.
      throw new Error(`receipt must be ${RECEIPT_MAX_LENGTH} characters or fewer`);
    }

    return request('/orders', {
      method: 'POST',
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: input.currency ?? 'INR',
        receipt: input.receipt,
        notes: input.notes ?? {},
      }),
    }, account);
  },

  createSubscription(input: RazorpaySubscriptionInput, account: RazorpayAccount = 'platform'): Promise<{
    id: string;
    status: string;
    short_url?: string;
    current_start?: number;
    current_end?: number;
  }> {
    return request('/subscriptions', {
      method: 'POST',
      body: JSON.stringify({
        plan_id: input.planId,
        total_count: input.totalCount,
        quantity: 1,
        customer_notify: true,
        notes: input.notes ?? {},
      }),
    }, account);
  },

  fetchPayment(
    paymentId: string,
    account: RazorpayAccount = 'platform'
  ): Promise<{ id: string; status: string; amount?: number; currency?: string }> {
    return request(`/payments/${requireRazorpayId('payment', paymentId)}`, {}, account);
  },

  fetchSubscription(subscriptionId: string, account: RazorpayAccount = 'platform'): Promise<{
    id: string;
    status: string;
    current_start?: number;
    current_end?: number;
    paid_count?: number;
  }> {
    return request(`/subscriptions/${requireRazorpayId('subscription', subscriptionId)}`, {}, account);
  },

  cancelSubscription(
    subscriptionId: string,
    cancelAtCycleEnd = true,
    account: RazorpayAccount = 'platform'
  ): Promise<{ id: string; status: string }> {
    const id = requireRazorpayId('subscription', subscriptionId);
    return request(`/subscriptions/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0 }),
    }, account);
  },

  /** Manual-capture accounts leave the payment in `authorized` until captured. */
  capturePayment(
    paymentId: string,
    amountPaise: number,
    currency = 'INR',
    account: RazorpayAccount = 'platform'
  ): Promise<{ id: string; status: string }> {
    const id = requireRazorpayId('payment', paymentId);
    return request(`/payments/${id}/capture`, {
      method: 'POST',
      body: JSON.stringify({ amount: amountPaise, currency }),
    }, account);
  },
};
