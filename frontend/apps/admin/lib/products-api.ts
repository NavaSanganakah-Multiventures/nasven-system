import { adminFetch } from './admin-api';

const ENDPOINT = '/api/v1/payments/admin/products';

export const MIN_PAISE = 100;
export const MAX_PAISE = 1_000_000_000;
export const MIN_UNITS = 1;
export const MAX_UNITS = 20;
export const REPORT_KIND = 'astrology_report';

export type ProductStatus = 'ACTIVE' | 'ARCHIVED';

export interface AdminProduct {
  product_code: string;
  name: string;
  product_kind: string;
  amount_paise: number;
  currency: string;
  status: ProductStatus;
  report_units: number | null;
  updated_at: string;
}

export interface ProductChange {
  amount_paise?: number;
  status?: ProductStatus;
  report_units?: number;
}

/** The session needs a fresh password check before prices may change. */
export class ReauthRequiredError extends Error {}
/** Someone else changed the product after it was loaded. */
export class ProductConflictError extends Error {}

export type RupeeParse = { ok: true; paise: number } | { ok: false; message: string };

/** Rupees text to paise with integer math only (no float rounding). Max two decimals. */
export function rupeesToPaise(text: string): RupeeParse {
  const value = text.trim().replace(/^₹\s*/, '');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value)) {
    return { ok: false, message: 'मूल्य रुपयों में लिखें, अधिकतम दो दशमलव (जैसे 499 या 499.50)।' };
  }
  const [whole, frac = ''] = value.split('.');
  const paise = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (paise < MIN_PAISE) return { ok: false, message: 'मूल्य कम से कम ₹1 होना चाहिए।' };
  if (paise > MAX_PAISE) return { ok: false, message: 'मूल्य ₹1,00,00,000 से अधिक नहीं हो सकता।' };
  return { ok: true, paise };
}

/** Paise to a plain rupee string for an input box: 49900 -> "499", 49950 -> "499.50". */
export function paiseToRupeeInput(paise: number): string {
  const whole = Math.floor(paise / 100);
  const rest = paise % 100;
  return rest === 0 ? String(whole) : `${whole}.${String(rest).padStart(2, '0')}`;
}

/** Display form with Indian digit grouping: 5000000 -> "₹50,000". */
export function formatRupees(paise: number): string {
  const whole = Math.floor(paise / 100).toLocaleString('en-IN');
  const rest = paise % 100;
  return rest === 0 ? `₹${whole}` : `₹${whole}.${String(rest).padStart(2, '0')}`;
}

/** Only the fields that differ from the loaded product. */
export function diffProduct(product: AdminProduct, next: { amount_paise: number; status: ProductStatus; report_units: number | null }): ProductChange {
  const change: ProductChange = {};
  if (next.amount_paise !== product.amount_paise) change.amount_paise = next.amount_paise;
  if (next.status !== product.status) change.status = next.status;
  if (product.report_units !== null && next.report_units !== null && next.report_units !== product.report_units) {
    change.report_units = next.report_units;
  }
  return change;
}

/**
 * Message shown after a 409. The server's current values are loaded into the
 * panel; the person's own attempted change is quoted so it can be re-entered
 * deliberately instead of being resent blindly.
 */
export function conflictMessage(attempted: ProductChange): string {
  const parts: string[] = [];
  if (attempted.amount_paise !== undefined) parts.push(`मूल्य ${formatRupees(attempted.amount_paise)}`);
  if (attempted.report_units !== undefined) parts.push(`PDF ${attempted.report_units}`);
  if (attempted.status !== undefined) parts.push(attempted.status === 'ACTIVE' ? 'स्थिति सक्रिय' : 'स्थिति संग्रहित');
  const tried = parts.length > 0 ? ` आपका प्रयास था: ${parts.join(', ')}।` : '';
  return `किसी और ने इस उत्पाद को बदल दिया है। नीचे नया मान दिखाया गया है, उसे देखकर ही बदलाव दोबारा जाँचें।${tried}`;
}

async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await adminFetch(ENDPOINT + path, {
    ...init,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  }).catch(() => { throw new Error('सर्वर से संपर्क नहीं हो सका। सूची रिफ्रेश करके स्थिति जाँचें।'); });
  const body = await res.json().catch(() => null);
  if (res.ok && body?.success === true && body.data) return body.data as T;
  // Server text is never shown as-is; only known codes map to fixed messages.
  const code = body?.error?.code;
  if (code === 'REAUTH_REQUIRED') throw new ReauthRequiredError();
  if (code === 'PRODUCT_CHANGED') throw new ProductConflictError('यह उत्पाद किसी और ने बदल दिया है। सूची रिफ्रेश करके फिर प्रयास करें।');
  if (res.status === 401 || res.status === 403) throw new Error('सुपरएडमिन अनुमति आवश्यक है (अनुमत IP और मान्य सत्र के साथ)।');
  if (res.status === 400) throw new Error('दर्ज मान अमान्य हैं। मूल्य, इकाइयाँ और स्थिति जाँचें।');
  if (res.status === 404) throw new Error('उत्पाद नहीं मिला। सूची रिफ्रेश करें।');
  throw new Error('अनुरोध विफल हुआ। सूची रिफ्रेश करके स्थिति जाँचें।');
}

export const productsApi = {
  async list(token: string): Promise<AdminProduct[]> {
    const { products } = await request<{ products: AdminProduct[] }>(token, '');
    return products;
  },
  /** Current server state after a conflict: the fresh list and this product's row (null if gone). */
  async refresh(token: string, productCode: string): Promise<{ rows: AdminProduct[]; product: AdminProduct | null }> {
    const rows = await productsApi.list(token);
    return { rows, product: rows.find(r => r.product_code === productCode) ?? null };
  },
  async update(token: string, product: AdminProduct, change: ProductChange): Promise<AdminProduct> {
    const data = await request<{ product: AdminProduct }>(token, '/' + encodeURIComponent(product.product_code), {
      method: 'PATCH',
      body: JSON.stringify({ ...change, expected_updated_at: product.updated_at }),
    });
    return data.product;
  },
};
