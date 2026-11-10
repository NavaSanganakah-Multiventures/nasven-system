import type {
  AuthProfile,
  AuthTokens,
  CreateInvoiceInput,
  CrmContactOption,
  CustomerLedgerItem,
  GstReportData,
  HealthData,
  Invoice,
  InvoiceStatus,
  LoginData,
  PaymentReceipt,
  RecordPaymentPayload,
  TwoFactorData,
  LedgerAccount,
  CreateAccountInput,
  BooksItem,
  CreateItemInput,
  CreditNote,
  CreateCreditNoteInput,
  TrialBalance,
  ProfitAndLoss,
  BalanceSheet,
  Vendor,
  CreateVendorInput,
  PurchaseBill,
  CreatePurchaseBillInput,
  ItcSummary,
  Expense,
  CreateExpenseInput,
  EInvoiceAttempt,
  GstCredential,
  SaveGstCredentialInput,
} from './types';

const ACCESS_TOKEN_KEY = 'nasven_books_access_token';
const REFRESH_TOKEN_KEY = 'nasven_books_refresh_token';

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'API_ERROR', status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export function apiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_CORE_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return 'http://localhost:3000';
  }
  return 'https://api.nasven.com';
}

const isBrowser = () => typeof window !== 'undefined';
// Session tokens are held in memory only. The authoritative session is the
// HttpOnly nasven_access_token cookie, which JavaScript cannot read.
let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;

export const getAccessToken = (): string | null => memoryAccessToken;
export const getRefreshToken = (): string | null => memoryRefreshToken;
export const hasStoredSession = (): boolean => Boolean(getAccessToken());

export function storeTokens(tokens: AuthTokens): void {
  if (!isBrowser()) return;
  memoryAccessToken = tokens.accessToken;
  memoryRefreshToken = tokens.refreshToken;
}

export function storeAccessToken(token: string): void {
  memoryAccessToken = token;
}

export function clearSession(): void {
  if (!isBrowser()) return;
  memoryAccessToken = null;
  memoryRefreshToken = null;
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new ApiError('The NASVEN Core API returned an unreadable response.', 'INVALID_RESPONSE', response.status);
  }
}

function errorFromPayload(payload: Record<string, unknown>, status: number): ApiError {
  const error = (payload.error ?? {}) as { code?: string; message?: string };
  return new ApiError(error.message || `API request failed with status ${status}.`, error.code || 'API_ERROR', status);
}

let booksRefreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (booksRefreshPromise) return booksRefreshPromise;

  const refreshToken = getRefreshToken();

  booksRefreshPromise = (async () => {
    try {
      const response = await fetch(`${apiBaseUrl()}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({}),
      });
      const payload = await readJson(response);
      if (!response.ok || payload.success === false) {
        clearSession();
        throw new ApiError('Your session has expired. Please sign in again.', 'SESSION_EXPIRED', 401);
      }

      // The API no longer returns tokens to browsers: it rotated the HttpOnly
      // cookie instead. A 200 here means the retry can go ahead with cookies.
      const data = payload.data as { accessToken?: string; refreshToken?: string; expiresIn?: string } | undefined;
      if (data?.accessToken) {
        storeAccessToken(data.accessToken);
        if (data.refreshToken) {
          storeTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken, expiresIn: data.expiresIn });
        }
      }
      return data?.accessToken ?? '';
    } catch (err: any) {
      if (err instanceof ApiError) throw err;
      throw new ApiError('Unable to reach the NASVEN Core API. Check network connection.', 'NETWORK_ERROR', 0);
    } finally {
      booksRefreshPromise = null;
    }
  })();

  return booksRefreshPromise;
}

interface RequestOptions {
  auth?: boolean;
  retry?: boolean;
  unwrap?: boolean;
}

async function request<T>(path: string, init: RequestInit = {}, options: RequestOptions = {}): Promise<T> {
  const { auth = true, retry = true, unwrap = true } = options;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };

  if (auth) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, { ...init, headers, credentials: 'include' });
  } catch {
    throw new ApiError('Unable to reach the NASVEN Core API. Check network connection.', 'NETWORK_ERROR', 0);
  }

  if (response.status === 401 && auth && retry) {
    await refreshAccessToken();
    return request<T>(path, init, { auth, retry: false, unwrap });
  }

  const payload = await readJson(response);
  if (!response.ok || payload.success === false) {
    throw errorFromPayload(payload, response.status);
  }

  return (unwrap ? payload.data : payload) as T;
}

export const booksApi = {
  async login(email: string, password: string): Promise<LoginData> {
    const data = await request<LoginData>('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, { auth: false, retry: false });
    if (data.tokens) storeTokens(data.tokens);
    return data;
  },

  async verifyTwoFactor(twoFactorToken: string, code: string): Promise<TwoFactorData> {
    const data = await request<TwoFactorData>('/api/v1/auth/2fa/verify', { method: 'POST', body: JSON.stringify({ twoFactorToken, code }) }, { auth: false, retry: false });
    if (data.tokens) storeTokens(data.tokens);
    return data;
  },

  async me(): Promise<AuthProfile> {
    return request<AuthProfile>('/api/v1/auth/me', { method: 'GET' });
  },

  async logout(): Promise<void> {
    try {
      if (getAccessToken()) await request('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      clearSession();
    }
  },

  async listInvoices(params?: { status?: string; q?: string; source_module?: string }): Promise<Invoice[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    if (params?.source_module) qs.set('source_module', params.source_module);
    const queryStr = qs.toString() ? `?${qs.toString()}` : '';
    const data = await request<{ total: number; invoices: Invoice[] }>(`/api/v1/books/invoices${queryStr}`, { method: 'GET' });
    if (!Array.isArray(data?.invoices)) {
      throw new ApiError('Invoice data was not returned in the expected format.', 'INVALID_RESPONSE');
    }
    return data.invoices;
  },

  async getInvoice(id: string): Promise<Invoice> {
    return request<Invoice>(`/api/v1/books/invoices/${encodeURIComponent(id)}`, { method: 'GET' });
  },

  async createInvoice(input: CreateInvoiceInput): Promise<Invoice> {
    return request<Invoice>('/api/v1/books/invoices', {
      method: 'POST',
      body: JSON.stringify({
        customerName: input.customerName.trim(),
        invoiceNumber: input.invoiceNumber?.trim() || undefined,
        customerGstin: input.customerGstin?.trim() || undefined,
        customerEmail: input.customerEmail?.trim() || undefined,
        customerPhone: input.customerPhone?.trim() || undefined,
        billingAddress: input.billingAddress?.trim() || undefined,
        dueDate: input.dueDate || undefined,
        notes: input.notes || undefined,
        terms: input.terms || undefined,
        status: input.status,
        sourceModule: input.sourceModule || 'MANUAL',
        sourceRefId: input.sourceRefId || undefined,
        items: input.items.map((it) => ({
          description: it.description.trim(),
          qty: Number(it.qty),
          unitPrice: Number(it.unitPrice),
        })),
      }),
    });
  },

  async listCrmContacts(): Promise<CrmContactOption[]> {
    try {
      const data = await request<any>('/api/v1/crm/contacts', { method: 'GET' });
      if (Array.isArray(data)) return data;
      if (data && Array.isArray(data.contacts)) return data.contacts;
      if (data && data.data && Array.isArray(data.data.contacts)) return data.data.contacts;
      return [];
    } catch {
      return [];
    }
  },

  async updateInvoiceStatus(id: string, status: InvoiceStatus, paymentMethod?: string): Promise<Invoice> {
    const res = await request<{ data: Invoice; message?: string }>(
      `/api/v1/books/invoices/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status, paymentMethod }) },
      { unwrap: false }
    );
    return (res as any).data || (res as any);
  },

  async deleteInvoice(id: string): Promise<string> {
    const data = await request<{ message?: string }>(`/api/v1/books/invoices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return data?.message || 'Invoice soft-deleted safely.';
  },

  getInvoicePdfUrl(id: string, print = false): string {
    return `${apiBaseUrl()}/api/v1/books/invoices/${encodeURIComponent(id)}/pdf${print ? '?print=true' : ''}`;
  },

  async recordPayment(id: string, payload: RecordPaymentPayload): Promise<{ payment: PaymentReceipt; invoice: Invoice }> {
    return request<{ payment: PaymentReceipt; invoice: Invoice }>(
      `/api/v1/books/invoices/${encodeURIComponent(id)}/payments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async listPayments(invoiceId?: string): Promise<{ total: number; payments: PaymentReceipt[] }> {
    const query = invoiceId ? `?invoiceId=${encodeURIComponent(invoiceId)}` : '';
    return request<{ total: number; payments: PaymentReceipt[] }>(`/api/v1/books/payments${query}`, { method: 'GET' });
  },

  async getCustomerLedger(): Promise<{ total: number; customers: CustomerLedgerItem[] }> {
    return request<{ total: number; customers: CustomerLedgerItem[] }>('/api/v1/books/customers', { method: 'GET' });
  },

  async getCustomers(query?: string): Promise<{ total: number; customers: CustomerLedgerItem[] }> {
    const q = query ? `?q=${encodeURIComponent(query)}` : '';
    return request<{ total: number; customers: CustomerLedgerItem[] }>(`/api/v1/books/customers${q}`, { method: 'GET' });
  },

  async createCustomer(payload: {
    firstName?: string;
    lastName?: string;
    name?: string;
    email?: string;
    phone?: string;
    gstin?: string;
    address?: string;
    institutionName?: string;
  }): Promise<{ success: boolean; data: any }> {
    return request<{ success: boolean; data: any }>('/api/v1/books/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async callCustomer(invoiceId: string, agentPhone?: string): Promise<{ success: boolean; message: string }> {
    return request<{ success: boolean; message: string }>(`/api/v1/books/invoices/${encodeURIComponent(invoiceId)}/call-customer`, {
      method: 'POST',
      body: JSON.stringify({ agentPhone }),
    });
  },

  async getGstReport(period?: string): Promise<GstReportData> {
    const query = period ? `?period=${encodeURIComponent(period)}` : '';
    return request<GstReportData>(`/api/v1/books/reports/gst${query}`, { method: 'GET' });
  },

  async health(): Promise<HealthData> {
    return request<HealthData>('/health', { method: 'GET' }, { auth: false, retry: false, unwrap: false });
  },

  async ensureBusinessOrg(orgName?: string): Promise<{
    isNew: boolean;
    orgId: string;
    orgName: string;
    role: string;
    accessToken: string;
  }> {
    const data = await request<{
      isNew: boolean;
      orgId: string;
      orgName: string;
      role: string;
      accessToken: string;
    }>('/api/v1/auth/ensure-business-org', {
      method: 'POST',
      body: JSON.stringify({ orgName }),
    });
    if (data?.accessToken) {
      storeAccessToken(data.accessToken);
    }
    return data;
  },

  async listMyOrgs(): Promise<Array<{
    orgId: string;
    orgName: string;
    orgType: string;
    role: string;
    isActiveOrg: boolean;
  }>> {
    const data = await request<{
      memberships: Array<{
        orgId: string;
        orgName: string;
        orgType: string;
        role: string;
        isActiveOrg: boolean;
      }>;
      activeOrgId: string;
    }>('/api/v1/auth/my-orgs', { method: 'GET' });
    return data?.memberships || [];
  },

  async switchOrg(orgId: string): Promise<{ accessToken: string; activeOrgId: string; role: string }> {
    const data = await request<{ accessToken: string; activeOrgId: string; role: string }>('/api/v1/auth/switch-org', {
      method: 'POST',
      body: JSON.stringify({ orgId }),
    });
    if (data?.accessToken) {
      storeAccessToken(data.accessToken);
    }
    return data;
  },
  // ---------------------------------------------------------------- ledger
  async listAccounts(): Promise<LedgerAccount[]> {
    const data = await request<{ total: number; accounts: LedgerAccount[] }>('/api/v1/books/accounts', { method: 'GET' });
    return data?.accounts || [];
  },

  async createAccount(input: CreateAccountInput): Promise<LedgerAccount> {
    return request<LedgerAccount>('/api/v1/books/accounts', { method: 'POST', body: JSON.stringify(input) });
  },

  async deactivateAccount(code: string): Promise<void> {
    await request(`/api/v1/books/accounts/${encodeURIComponent(code)}`, { method: 'DELETE' });
  },

  async listItems(q?: string): Promise<BooksItem[]> {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    const data = await request<{ total: number; items: BooksItem[] }>(`/api/v1/books/items${query}`, { method: 'GET' });
    return data?.items || [];
  },

  async createItem(input: CreateItemInput): Promise<BooksItem> {
    return request<BooksItem>('/api/v1/books/items', { method: 'POST', body: JSON.stringify(input) });
  },

  async deactivateItem(id: string): Promise<void> {
    await request(`/api/v1/books/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async listCreditNotes(): Promise<CreditNote[]> {
    const data = await request<{ total: number; creditNotes: CreditNote[] }>('/api/v1/books/credit-notes', { method: 'GET' });
    return data?.creditNotes || [];
  },

  async createCreditNote(input: CreateCreditNoteInput): Promise<CreditNote> {
    return request<CreditNote>('/api/v1/books/credit-notes', { method: 'POST', body: JSON.stringify(input) });
  },

  async trialBalance(params?: { from?: string; to?: string }): Promise<TrialBalance> {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<TrialBalance>(`/api/v1/books/reports/trial-balance${query}`, { method: 'GET' });
  },

  async profitAndLoss(params?: { from?: string; to?: string }): Promise<ProfitAndLoss> {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<ProfitAndLoss>(`/api/v1/books/reports/profit-loss${query}`, { method: 'GET' });
  },

  async balanceSheet(asOf?: string): Promise<BalanceSheet> {
    const query = asOf ? `?as_of=${encodeURIComponent(asOf)}` : '';
    return request<BalanceSheet>(`/api/v1/books/reports/balance-sheet${query}`, { method: 'GET' });
  },
  // ------------------------------------------------------------- payables
  async listVendors(q?: string): Promise<Vendor[]> {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    const data = await request<{ total: number; vendors: Vendor[] }>(`/api/v1/books/vendors${query}`, { method: 'GET' });
    return data?.vendors || [];
  },

  async createVendor(input: CreateVendorInput): Promise<Vendor> {
    return request<Vendor>('/api/v1/books/vendors', { method: 'POST', body: JSON.stringify(input) });
  },

  async listPurchaseBills(params?: { status?: string; from?: string; to?: string }): Promise<PurchaseBill[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    const data = await request<{ total: number; purchaseBills: PurchaseBill[] }>(`/api/v1/books/purchase-bills${query}`, { method: 'GET' });
    return data?.purchaseBills || [];
  },

  async createPurchaseBill(input: CreatePurchaseBillInput): Promise<PurchaseBill> {
    return request<PurchaseBill>('/api/v1/books/purchase-bills', { method: 'POST', body: JSON.stringify(input) });
  },

  async payPurchaseBill(id: string, amount: number, paymentMethod = 'NEFT'): Promise<{ outstanding: number }> {
    return request<{ outstanding: number }>(`/api/v1/books/purchase-bills/${encodeURIComponent(id)}/payments`, {
      method: 'POST',
      body: JSON.stringify({ amount, paymentMethod }),
    });
  },

  async itcSummary(params?: { from?: string; to?: string }): Promise<ItcSummary> {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<ItcSummary>(`/api/v1/books/reports/itc-summary${query}`, { method: 'GET' });
  },

  async listExpenses(params?: { from?: string; to?: string; category?: string }): Promise<Expense[]> {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.category) qs.set('category', params.category);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    const data = await request<{ total: number; expenses: Expense[] }>(`/api/v1/books/expenses${query}`, { method: 'GET' });
    return data?.expenses || [];
  },

  async createExpense(input: CreateExpenseInput): Promise<Expense> {
    return request<Expense>('/api/v1/books/expenses', { method: 'POST', body: JSON.stringify(input) });
  },

  async generateEInvoice(invoiceId: string): Promise<EInvoiceAttempt> {
    return request<EInvoiceAttempt>(`/api/v1/books/invoices/${encodeURIComponent(invoiceId)}/einvoice`, { method: 'POST', body: JSON.stringify({}) });
  },
  // ------------------------------------------------------- GST credentials
  async listGstCredentials(): Promise<GstCredential[]> {
    const data = await request<{ total: number; credentials: GstCredential[] }>('/api/v1/books/gst-credentials', { method: 'GET' });
    return data?.credentials || [];
  },

  async saveGstCredential(input: SaveGstCredentialInput): Promise<GstCredential> {
    return request<GstCredential>('/api/v1/books/gst-credentials', { method: 'POST', body: JSON.stringify(input) });
  },

  async deleteGstCredential(id: string): Promise<void> {
    await request(`/api/v1/books/gst-credentials/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async testGstCredential(id: string): Promise<{ ok: boolean; status: string; message: string }> {
    return request<{ ok: boolean; status: string; message: string }>(
      `/api/v1/books/gst-credentials/${encodeURIComponent(id)}/test`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },
};
