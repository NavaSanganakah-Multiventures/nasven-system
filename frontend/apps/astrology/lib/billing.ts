// Astrology NASA — dual-gateway billing client (Razorpay + Zoho Payments).
// No price is computed here: the server sends every amount and signature from PostgreSQL.

import {
  clearAuthState,
  fetchWithTimeout,
  getAstroApiBaseUrl,
  getAccessToken,
  notifySessionExpired,
  refreshAuthSession,
} from './api-client';
import type { ZohoCreatedSession } from './zoho-billing';

export interface GatewayAvailability {
  razorpay: boolean;
  zoho: boolean;
}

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
  description?: string | null;
  razorpay_synced?: boolean;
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
  amountPaise?: number;
  currency?: string;
  planName?: string;
  description?: string | null;
}

export interface BillingSubscriptionItem {
  id: string;
  plan_code: string;
  plan_name: string | null;
  period: string | null;
  amount_paise: number | string | null;
  currency: string | null;
  status: string;
  gateway: string;
  paid_count: number;
  total_count: number | null;
  current_start: string | null;
  current_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
}

export interface BillingPaymentItem {
  id: string;
  product_kind: string;
  product_ref: string | null;
  plan_code: string | null;
  amount_paise: number | string;
  currency: string;
  status: string;
  gateway: string;
  created_at: string;
}

export interface UserBillingStatus {
  gateways: GatewayAvailability;
  subscriptions: BillingSubscriptionItem[];
  recentPayments: BillingPaymentItem[];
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
  if (response.status === 401) {
    const renewed = await refreshAuthSession();
    if (renewed) {
      response = await send();
    }
    if (response.status === 401) {
      clearAuthState();
      notifySessionExpired();
    }
  }
  const body = (await response.json().catch(() => null)) as Envelope<T> | null;

  if (!response.ok || !body?.success || !body?.data) {
    throw new Error(`${body?.error?.message || 'Request failed'} (HTTP ${response.status})`);
  }
  return body.data;
}

export async function fetchBillingCatalog(): Promise<{
  plans: PlanRow[];
  gateways: GatewayAvailability;
}> {
  const data = await call<{ plans: PlanRow[]; gateways?: GatewayAvailability }>('/plans');
  return {
    plans: data.plans,
    gateways: data.gateways ?? { razorpay: false, zoho: false },
  };
}

export async function fetchBillingPlans(): Promise<PlanRow[]> {
  const { plans } = await fetchBillingCatalog();
  return plans;
}

export async function fetchBillingProducts(): Promise<{
  products: ProductRow[];
  gateways: GatewayAvailability;
}> {
  const data = await call<{ products: ProductRow[]; gateways?: GatewayAvailability }>(
    '/billing/products'
  );
  return {
    products: data.products,
    gateways: data.gateways ?? { razorpay: false, zoho: false },
  };
}

export const createReportOrder = (productCode: string) =>
  call<CreatedOrder>('/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ productCode }),
  });

export const startPlanSubscription = (planCode: string) =>
  call<CreatedSubscription>('/billing/subscribe', {
    method: 'POST',
    body: JSON.stringify({ planCode }),
  });

export const confirmReportPayment = (payload: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}) =>
  call<{ orderRef: string; productCode: string }>('/billing/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const confirmSubscriptionPayment = (payload: {
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
}) =>
  call<{ subscriptionId: string; planCode: string; status: string }>('/billing/subscribe/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const startZohoPlanSubscription = (planCode: string) =>
  call<ZohoCreatedSession>('/billing/zoho/subscribe', {
    method: 'POST',
    body: JSON.stringify({ planCode }),
  });

export const createZohoReportOrder = (productCode: string) =>
  call<ZohoCreatedSession>('/billing/zoho/checkout', {
    method: 'POST',
    body: JSON.stringify({ productCode }),
  });

export const confirmZohoPayment = (payload: {
  paymentId: string;
  paymentSessionId: string;
  signature: string;
}) =>
  call<{ kind: string; code: string; planActivated: boolean }>('/billing/zoho/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const fetchBillingStatus = () => call<UserBillingStatus>('/billing/status');

export const cancelMySubscription = (subscriptionId: string) =>
  call<{ id: string; status: string; cancelAtPeriodEnd: boolean }>(
    `/billing/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    { method: 'POST' }
  );

export interface RazorpayCheckout {
  open(): void;
  on(event: string, handler: (payload: unknown) => void): void;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout;
}

let checkoutScriptPromise: Promise<boolean> | null = null;

/** Loads Razorpay checkout.js once; repeated calls reuse the same promise. */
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

/** Opens Razorpay Checkout for a one-time report order. */
export async function openRazorpayCheckout(
  order: CreatedOrder,
  customer: { name?: string; email?: string; contact?: string }
): Promise<{ razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }> {
  const ready = await loadRazorpayScript();
  if (!ready) throw new Error('Payment window could not be loaded');

  const Checkout = (window as RazorpayWindow).Razorpay;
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
        ondismiss: () => reject(new Error('भुगतान विंडो पूरी होने से पहले बंद कर दी गई')),
      },
    });
    instance.open();
  });
}

/** Opens Razorpay Checkout in-app for a recurring subscription. */
export async function openRazorpaySubscriptionCheckout(
  subscription: CreatedSubscription,
  customer: { name?: string; email?: string; contact?: string }
): Promise<{
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
}> {
  const ready = await loadRazorpayScript();
  if (!ready) throw new Error('Razorpay Checkout लोड नहीं हो सका');

  const Checkout = (window as RazorpayWindow).Razorpay;
  if (!Checkout) throw new Error('Razorpay Checkout उपलब्ध नहीं है');

  return new Promise((resolve, reject) => {
    const instance = new Checkout({
      key: subscription.keyId,
      subscription_id: subscription.razorpaySubscriptionId,
      name: 'NASVEN Jyotish',
      description: subscription.description || `Jyotish ${subscription.planName || subscription.planCode}`,
      prefill: customer,
      theme: { color: '#f59e0b' },
      handler: (response: Record<string, string>) => {
        resolve({
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySubscriptionId:
            response.razorpay_subscription_id || subscription.razorpaySubscriptionId,
          razorpaySignature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss: () => reject(new Error('भुगतान विंडो पूरी होने से पहले बंद कर दी गई')),
      },
    });
    instance.open();
  });
}
