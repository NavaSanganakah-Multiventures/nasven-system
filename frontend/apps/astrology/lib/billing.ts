// Astrology NASA — billing client.
// Talks to /api/v1/astrology/billing/* and opens Razorpay Checkout.
// No price is computed here: the server sends the amount from the database.

import { fetchWithTimeout, getAstroApiBaseUrl, getAccessToken, refreshAuthSession } from './api-client';

export interface PlanRow {
  name: string;
  dashboard_limit: number;
  api_limit: number;
  price_inr: number;
  amount_paise: number;
  currency: string;
  plan_code: string | null;
  period: string | null;
  interval_count: number | null;
  purchasable: boolean;
}

export interface ProductRow {
  product_code: string;
  name: string;
  description: string | null;
  amount_paise: number;
  currency: string;
}

export interface CreatedOrder {
  orderRef: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  productName: string;
}

export interface CreatedSubscription {
  planCode: string;
  razorpaySubscriptionId: string;
  shortUrl: string | null;
  keyId: string;
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = () => {
    const token = getAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetchWithTimeout(`${getAstroApiBaseUrl()}${path}`, { ...init, headers });
  };

  let response = await send();
  // Billing used to bypass the shared client, so an expired access token broke
  // checkout even though the refresh token could have renewed it.
  if (response.status === 401) {
    const renewed = await refreshAuthSession();
    if (renewed) {
      response = await send();
    }
  }
  const body = (await response.json().catch(() => null)) as Envelope<T> | null;

  if (!response.ok || !body?.success || !body?.data) {
    throw new Error(
      `${body?.error?.message || 'Request failed'} (HTTP ${response.status})`
    );
  }
  return body.data;
}

export async function fetchBillingPlans(): Promise<PlanRow[]> {
  const data = await call<{ plans: PlanRow[] }>('/plans');
  return data.plans;
}

export async function fetchBillingProducts(): Promise<ProductRow[]> {
  const data = await call<{ products: ProductRow[] }>('/billing/products');
  return data.products;
}

export async function createReportOrder(productCode: string): Promise<CreatedOrder> {
  return call<CreatedOrder>('/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ productCode }),
  });
}

/**
 * The number of billing cycles is decided on the server from the plan's own
 * period (monthly → 12, quarterly → 4, yearly → 1), so a yearly plan is not
 * silently charged as twelve monthly cycles.
 */
export async function startPlanSubscription(planCode: string): Promise<CreatedSubscription> {
  return call<CreatedSubscription>('/billing/subscribe', {
    method: 'POST',
    body: JSON.stringify({ planCode }),
  });
}

export async function confirmReportPayment(payload: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<{ orderRef: string; productCode: string }> {
  return call<{ orderRef: string; productCode: string }>('/billing/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface RazorpayCheckout {
  open(): void;
  on(event: string, handler: (payload: unknown) => void): void;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout;
}

let checkoutScriptPromise: Promise<boolean> | null = null;

/** Loads checkout.js once; repeated calls reuse the same promise and tag. */
export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const host = window as RazorpayWindow;
  if (host.Razorpay) return Promise.resolve(true);
  if (checkoutScriptPromise) return checkoutScriptPromise;

  checkoutScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean((window as RazorpayWindow).Razorpay));
    script.onerror = () => {
      checkoutScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return checkoutScriptPromise;
}

/** Opens Razorpay Checkout for a created order and resolves with the result. */
export async function openRazorpayCheckout(
  order: CreatedOrder,
  customer: { name?: string; email?: string; contact?: string }
): Promise<{ razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }> {
  const ready = await loadRazorpayScript();
  if (!ready) throw new Error('Payment window could not be loaded');

  const host = window as RazorpayWindow;
  const Checkout = host.Razorpay;
  if (!Checkout) throw new Error('Payment window could not be loaded');

  return new Promise((resolve, reject) => {
    const instance = new Checkout({
      key: order.keyId,
      amount: order.amountPaise,
      currency: order.currency,
      name: 'Nasven',
      description: order.productName,
      order_id: order.razorpayOrderId,
      prefill: customer,
      theme: { color: '#f59e0b' },
      handler: (response: Record<string, string>) => {
        resolve({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss: () => reject(new Error('Payment window closed before completion')),
      },
    });
    instance.open();
  });
}
