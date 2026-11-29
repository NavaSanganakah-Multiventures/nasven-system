/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Razorpay REST client — plans, orders and subscriptions.
 *
 * Rule 18: uses only `fetch` and reads credentials from core/config/env.ts, so
 * the same file runs on the VPS (Node) and on Cloudflare Workers unchanged.
 * No plan id, amount or price lives here; callers pass what the database holds.
 */

import { env } from '../../core/config/env';

const API_BASE = 'https://api.razorpay.com/v1';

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

export class RazorpayError extends Error {
  public readonly status: number;
  public readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Razorpay request failed with status ${status}`);
    this.name = 'RazorpayError';
    this.status = status;
    this.body = body;
  }
}

export function razorpayConfigured(): boolean {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

function authHeader(): string {
  const pair = `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`;
  return `Basic ${btoa(pair)}`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!razorpayConfigured()) {
    throw new RazorpayError(503, { message: 'Razorpay keys are not configured' });
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    throw new RazorpayError(response.status, payload);
  }

  return payload as T;
}

export const razorpay = {
  createPlan(input: RazorpayPlanInput): Promise<RazorpayPlanEntity> {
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
    });
  },

  async listPlans(count = 100): Promise<RazorpayPlanEntity[]> {
    const data = await request<{ items?: RazorpayPlanEntity[] }>(
      `/plans?count=${count}`
    );
    return data.items ?? [];
  },

  createOrder(input: RazorpayOrderInput): Promise<{ id: string; status: string; amount: number }> {
    return request('/orders', {
      method: 'POST',
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: input.currency ?? 'INR',
        receipt: input.receipt,
        notes: input.notes ?? {},
      }),
    });
  },

  createSubscription(input: RazorpaySubscriptionInput): Promise<{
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
    });
  },

  fetchPayment(paymentId: string): Promise<Record<string, unknown>> {
    return request(`/payments/${paymentId}`);
  },
};
