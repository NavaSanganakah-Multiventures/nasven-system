// Zoho Payments (India Edition) browser SDK loader & widget checkout helper.

export interface ZohoCreatedSession {
  gateway: 'ZOHO';
  kind: 'plan' | 'report';
  code: string;
  itemName: string;
  amountPaise: number;
  amountInr: string;
  currency: string;
  paymentSessionId: string;
  accountId: string;
  apiKey: string;
  isTestMode: boolean;
}

interface ZohoPaymentsInstance {
  requestPaymentMethod(options: Record<string, unknown>): Promise<Record<string, unknown>>;
  close?: () => Promise<void> | void;
}

interface ZohoWindow extends Window {
  ZPayments?: new (config: Record<string, unknown>) => ZohoPaymentsInstance;
}

let zohoScriptPromise: Promise<boolean> | null = null;

/** Loads Zoho Payments zpayments.js once; failed loads reset the cached promise. */
export function loadZohoPaymentsScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const host = window as ZohoWindow;
  if (host.ZPayments) return Promise.resolve(true);
  if (zohoScriptPromise) return zohoScriptPromise;

  zohoScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://static.zohocdn.com/zpay/zpay-js/v1/zpayments.js';
    script.async = true;
    script.onload = () => resolve(Boolean((window as ZohoWindow).ZPayments));
    script.onerror = () => {
      zohoScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return zohoScriptPromise;
}

/** Opens the embedded Zoho Payments widget in-app and returns callback signature fields. */
export async function openZohoCheckoutWidget(
  session: ZohoCreatedSession,
  customer: { name?: string; email?: string; contact?: string }
): Promise<{ paymentId: string; paymentSessionId: string; signature: string }> {
  const ready = await loadZohoPaymentsScript();
  if (!ready) throw new Error('Zoho Payments विंडो लोड नहीं हो सकी');

  const ZPayments = (window as ZohoWindow).ZPayments;
  if (!ZPayments) throw new Error('Zoho Payments SDK उपलब्ध नहीं है');

  const instance = new ZPayments({
    account_id: session.accountId,
    domain: 'IN',
    otherOptions: {
      api_key: session.apiKey,
      is_test_mode: session.isTestMode,
    },
  });

  try {
    const res = await instance.requestPaymentMethod({
      payments_session_id: session.paymentSessionId,
      payment_session_id: session.paymentSessionId,
      amount: session.amountInr,
      currency_code: session.currency || 'INR',
      description: session.itemName,
      business: 'NASVEN Jyotish',
      customer_details: {
        name: customer.name || undefined,
        email: customer.email || undefined,
        phone: customer.contact || undefined,
      },
    });

    const paymentId = String(res?.payment_id || '');
    const paymentSessionId = String(
      res?.payments_session_id || res?.payment_session_id || session.paymentSessionId
    );
    const signature = String(res?.signature || '');
    if (!paymentId || !signature) {
      throw new Error('Zoho भुगतान सत्यापन डेटा प्राप्त नहीं हुआ');
    }
    return { paymentId, paymentSessionId, signature };
  } catch (err) {
    const e = err as { code?: string; message?: string };
    if (e?.code === 'widget_closed') {
      throw new Error('भुगतान पूरा होने से पहले विंडो बंद कर दी गई');
    }
    throw new Error(e?.message || 'Zoho भुगतान पूरा नहीं हो सका');
  } finally {
    if (typeof instance.close === 'function') {
      await Promise.resolve(instance.close()).catch(() => undefined);
    }
  }
}
