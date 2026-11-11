import {
  AiAnalysisResult,
  AuthLoginResponse,
  Contact,
  CreateContactInput,
  UpdateContactInput,
  User,
  Deal,
  CreateDealInput,
  UpdateDealInput,
  DealStage,
  PipelineSummary,
  DeskTicket,
  CreateTicketInput,
  TicketStatus,
  TicketPriority,
  TicketMessage,
  Profile360Result,
  CrmActivity,
} from './types';
import { INITIAL_CONTACTS, INITIAL_USER, INITIAL_DEALS, INITIAL_TICKETS } from './mock-data';


function getCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const hostname = window.location.hostname;
  if (hostname.endsWith('.nasven.com') || hostname === 'nasven.com') return '.nasven.com';
  if (hostname.endsWith('.navasanganakah.com') || hostname === 'navasanganakah.com') return '.navasanganakah.com';
  return '';
}

function getCookie(name: string): string | null {
  if (typeof window === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookie(name: string, value: string, days = 30): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? '; domain=' + domain : '';
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const secureStr = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = name + '=' + encodeURIComponent(value) + '; path=/; expires=' + expires + '; SameSite=Lax' + domainStr + secureStr;
}

function clearCookie(name: string): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? '; domain=' + domain : '';
  document.cookie = name + '=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax' + domainStr;
}

const DEFAULT_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.nasven.com';

class NasvenApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private isRefreshing = false;
  private refreshSubscribers: ((token: string) => void)[] = [];
  private fallbackStoreKey = 'nasven_crm_contacts_v1';
  private fallbackUserKey = 'nasven_crm_user_v1';
  private fallbackDealsKey = 'nasven_crm_deals_v1';
  private fallbackTicketsKey = 'nasven_crm_tickets_v1';

  constructor(baseUrl: string = DEFAULT_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    if (typeof window !== 'undefined') {
      this.accessToken = localStorage.getItem('nasven_access_token') || getCookie('nasven_access_token');
      this.refreshToken = localStorage.getItem('nasven_refresh_token');
      this.initFallbackStorage();
    }
  }

  private initFallbackStorage() {
    if (typeof window === 'undefined') return;
    if (!localStorage.getItem(this.fallbackStoreKey)) {
      localStorage.setItem(
        this.fallbackStoreKey,
        JSON.stringify(INITIAL_CONTACTS)
      );
    }
    if (!localStorage.getItem(this.fallbackUserKey)) {
      localStorage.setItem(this.fallbackUserKey, JSON.stringify(INITIAL_USER));
    }
    if (!localStorage.getItem(this.fallbackDealsKey)) {
      localStorage.setItem(this.fallbackDealsKey, JSON.stringify(INITIAL_DEALS));
    }
    if (!localStorage.getItem(this.fallbackTicketsKey)) {
      localStorage.setItem(this.fallbackTicketsKey, JSON.stringify(INITIAL_TICKETS));
    }
  }

  public setTokens(access: string | null, refresh?: string | null) {
    this.accessToken = access;
    if (typeof window !== 'undefined') {
      if (access) { localStorage.setItem('nasven_access_token', access); setCookie('nasven_access_token', access); }
      else { localStorage.removeItem('nasven_access_token'); clearCookie('nasven_access_token'); }

      if (refresh !== undefined) {
        this.refreshToken = refresh;
        if (refresh) localStorage.setItem('nasven_refresh_token', refresh);
        else localStorage.removeItem('nasven_refresh_token');
      }
    }
  }

  public getAccessToken(): string | null {
    return this.accessToken;
  }

  public getRefreshToken(): string | null {
    return this.refreshToken;
  }

  public clearTokens() {
    this.setTokens(null, null);
  }

  private onTokenRefreshed(token: string) {
    this.refreshSubscribers.forEach((callback) => callback(token));
    this.refreshSubscribers = [];
  }

  private addRefreshSubscriber(callback: (token: string) => void) {
    this.refreshSubscribers.push(callback);
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{ data: T; isFallback?: boolean }> {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.accessToken && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (response.status === 401 && this.refreshToken) {
        if (!this.isRefreshing) {
          this.isRefreshing = true;
          try {
            const newTokens = await this.refreshAccessToken();
            this.isRefreshing = false;
            this.onTokenRefreshed(newTokens.accessToken);
          } catch (refreshErr) {
            this.isRefreshing = false;
            this.clearTokens();
            throw refreshErr;
          }
        }

        const retryToken = await new Promise<string>((resolve) => {
          this.addRefreshSubscriber(resolve);
        });

        headers['Authorization'] = `Bearer ${retryToken}`;
        const retriedResponse = await fetch(url, { ...options, headers });
        if (!retriedResponse.ok) {
          const errJson = await retriedResponse.json().catch(() => ({}));
          throw new Error(errJson?.error?.message || errJson?.error || errJson?.message || `HTTP error ${retriedResponse.status}`);
        }
        const json = await retriedResponse.json();
        return { data: json.data || json };
      }

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || errJson?.error || errJson?.message || `HTTP error ${response.status}`);
      }

      const json = await response.json();
      return { data: json.data !== undefined ? json.data : json };
    } catch (err: any) {
      if (typeof window !== 'undefined' && localStorage.getItem('nasven_crm_offline_mode') === 'true') {
        return this.executeFallback<T>(endpoint, options);
      }
      throw err;
    }
  }

  private async refreshAccessToken(): Promise<{
    accessToken: string;
    expiresIn: string;
  }> {
    const refreshUrl = `${this.baseUrl}/api/v1/auth/refresh`;
    const res = await fetch(refreshUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: this.refreshToken }),
    });

    if (!res.ok) {
      throw new Error('Refresh token invalid or expired');
    }

    const json = await res.json();
    const tokenData = json.data;
    this.setTokens(tokenData.accessToken);
    return tokenData;
  }

  // Fallback simulator for offline or sandboxed environment
  private executeFallback<T>(
    endpoint: string,
    options: RequestInit
  ): { data: T; isFallback: boolean } {
    this.initFallbackStorage();
    const method = (options.method || 'GET').toUpperCase();

    // /api/v1/auth/login
    if (endpoint.includes('/api/v1/auth/login') && method === 'POST') {
      const body = options.body ? JSON.parse(options.body as string) : {};
      const user = INITIAL_USER;
      user.email = body.email || user.email;
      const payload: AuthLoginResponse['data'] = {
        user,
        tokens: {
          accessToken: 'mock_jwt_access_' + Math.random().toString(36).substring(2),
          refreshToken: 'mock_jwt_refresh_' + Math.random().toString(36).substring(2),
          expiresIn: '15m',
        },
      };
      this.setTokens(payload.tokens.accessToken, payload.tokens.refreshToken);
      return { data: payload as unknown as T, isFallback: true };
    }

    // /api/v1/auth/me
    if (endpoint.includes('/api/v1/auth/me')) {
      const stored = localStorage.getItem(this.fallbackUserKey);
      const user = stored ? JSON.parse(stored) : INITIAL_USER;
      return { data: user as unknown as T, isFallback: true };
    }

    // /api/v1/crm/contacts (GET list or POST create)
    if (endpoint.includes('/api/v1/crm/contacts')) {
      const raw = localStorage.getItem(this.fallbackStoreKey) || '[]';
      let contacts: Contact[] = JSON.parse(raw);

      // Detail GET /api/v1/crm/contacts/:id
      const idMatch = endpoint.match(/\/api\/v1\/crm\/contacts\/([a-zA-Z0-9-]+)$/);
      if (idMatch && method === 'GET') {
        const found = contacts.find((c) => c.id === idMatch[1]);
        if (!found) throw new Error('Contact not found');
        return { data: found as unknown as T, isFallback: true };
      }

      // Update PUT /api/v1/crm/contacts/:id
      if (idMatch && (method === 'PUT' || method === 'PATCH')) {
        const body: UpdateContactInput = options.body
          ? JSON.parse(options.body as string)
          : {};
        const index = contacts.findIndex((c) => c.id === idMatch[1]);
        if (index === -1) throw new Error('Contact not found');

        const existing = contacts[index];
        const updated: Contact = {
          ...existing,
          first_name: body.firstName ?? existing.first_name,
          last_name: body.lastName ?? existing.last_name,
          email: body.email ?? existing.email,
          phone: body.phone ?? existing.phone,
          lead_status: body.leadStatus ?? existing.lead_status,
          custom_fields: {
            ...existing.custom_fields,
            ...(body.customFields || {}),
          },
          updated_at: new Date().toISOString(),
        };

        contacts[index] = updated;
        localStorage.setItem(this.fallbackStoreKey, JSON.stringify(contacts));
        return { data: updated as unknown as T, isFallback: true };
      }

      // Delete DELETE /api/v1/crm/contacts/:id
      if (idMatch && method === 'DELETE') {
        contacts = contacts.filter((c) => c.id !== idMatch[1]);
        localStorage.setItem(this.fallbackStoreKey, JSON.stringify(contacts));
        return {
          data: { success: true, message: 'Deleted' } as unknown as T,
          isFallback: true,
        };
      }

      // List GET /api/v1/crm/contacts
      if (method === 'GET') {
        return {
          data: {
            total: contacts.length,
            limit: 50,
            offset: 0,
            contacts,
          } as unknown as T,
          isFallback: true,
        };
      }

      // Bulk Import POST /api/v1/crm/contacts/bulk
      if (endpoint.includes('/bulk') && method === 'POST') {
        const body = options.body ? JSON.parse(options.body as string) : {};
        const incoming = Array.isArray(body.contacts) ? body.contacts : [];
        const newContacts: Contact[] = incoming.map((c: any) => ({
          id: 'lead_' + Math.random().toString(36).substring(2, 10),
          org_id: INITIAL_USER.orgId,
          first_name: c.firstName || 'Lead',
          last_name: c.lastName || '',
          email: c.email || '',
          phone: c.phone || '',
          lead_status: c.leadStatus || 'NEW',
          custom_fields: c.customFields || {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));
        contacts.unshift(...newContacts);
        localStorage.setItem(this.fallbackStoreKey, JSON.stringify(contacts));
        return { data: { importedCount: newContacts.length, contacts: newContacts } as unknown as T, isFallback: true };
      }

      // 360 Profile GET /api/v1/crm/contacts/:id/profile-360
      if (endpoint.includes('/profile-360')) {
        const parts = endpoint.split('/');
        const contactId = parts[parts.length - 2];
        const contact = contacts.find((c) => c.id === contactId) || contacts[0];
        const deals: Deal[] = JSON.parse(localStorage.getItem(this.fallbackDealsKey) || '[]');
        const tickets: DeskTicket[] = JSON.parse(localStorage.getItem(this.fallbackTicketsKey) || '[]');
        const contactDeals = deals.filter((d) => d.contact_id === contactId);
        const contactTickets = tickets.filter((t) => t.creator_id === contactId || t.subject.includes(contact?.first_name || ''));

        const profile360: Profile360Result = {
          contact,
          metrics: {
            totalBilled: 125000,
            totalPaid: 75000,
            outstandingBalance: 50000,
            openTicketsCount: contactTickets.filter((t) => t.status === 'OPEN').length,
            activeCoursesCount: 1,
            dealsCount: contactDeals.length,
          },
          books: {
            invoices: [
              {
                id: 'inv_mesh_1',
                invoice_number: 'INV-2026-0089',
                total_amount: 125000,
                paid_amount: 75000,
                status: 'PARTIAL',
                due_date: '2026-12-15',
                source_module: 'crm',
                created_at: new Date().toISOString(),
              },
            ],
          },
          lms: {
            enrollments: [
              {
                batch_id: 'batch_mesh_1',
                batch_name: 'Aditya Sanskrit Shloka & Vedanta Cohort',
                grade_level: 'Advanced Acharya',
                is_active: true,
                enrolled_date: '2026-10-15',
              },
            ],
          },
          desk: {
            tickets: contactTickets.map((t) => ({
              id: t.id,
              subject: t.subject,
              status: t.status,
              priority: t.priority,
              created_at: t.created_at,
            })),
          },
          crm: {
            deals: contactDeals.map((d) => ({
              id: d.id,
              title: d.title,
              amount: d.amount,
              stage: d.pipeline_stage,
              expected_close_date: d.expected_close_date,
              created_at: d.created_at,
            })),
          },
        };
        return { data: profile360 as unknown as T, isFallback: true };
      }

      // Create POST /api/v1/crm/contacts
      if (method === 'POST') {
        const body: CreateContactInput = options.body
          ? JSON.parse(options.body as string)
          : {};
        const newContact: Contact = {
          id: 'lead_' + Math.random().toString(36).substring(2, 10),
          org_id: INITIAL_USER.orgId,
          first_name: body.firstName || 'New',
          last_name: body.lastName || 'Contact',
          email: body.email || '',
          phone: body.phone || '',
          lead_status: body.leadStatus || 'NEW',
          custom_fields: body.customFields || {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        contacts.unshift(newContact);
        localStorage.setItem(this.fallbackStoreKey, JSON.stringify(contacts));
        return { data: newContact as unknown as T, isFallback: true };
      }
    }

    // /api/v1/ai/analyze-lead
    if (endpoint.includes('/api/v1/ai/analyze-lead')) {
      const body = options.body ? JSON.parse(options.body as string) : {};
      const text = `${body.leadText || ''} ${body.notes || ''}`.toLowerCase();

      let score = 75;
      let tier: 'HOT' | 'WARM' | 'COLD' = 'WARM';
      let nextStep = 'Conduct secondary discovery call to confirm scope.';

      if (
        text.includes('urgent') ||
        text.includes('today') ||
        text.includes('demo') ||
        text.includes('1000') ||
        text.includes('fee') ||
        text.includes('gurukul')
      ) {
        score = 92;
        tier = 'HOT';
        nextStep =
          'Schedule immediate discovery call and WhatsApp demo before 4 PM.';
      } else if (text.includes('budget') || text.includes('next year')) {
        score = 42;
        tier = 'COLD';
        nextStep = 'Send introductory curriculum brochure and check in next quarter.';
      }

      const result: AiAnalysisResult = {
        leadScore: score,
        qualityTier: tier,
        recommendedNextStep: nextStep,
        provider: 'gemini-3.5-flash',
        latencyMs: 340,
      };

      return { data: result as unknown as T, isFallback: true };
    }

    // /api/v1/crm/deals/summary
    if (endpoint.includes('/api/v1/crm/deals/summary')) {
      const deals: Deal[] = JSON.parse(localStorage.getItem(this.fallbackDealsKey) || '[]');
      const stages: Record<string, { count: number; totalAmount: number }> = {};
      let totalDeals = 0;
      let totalValue = 0;
      let wonValue = 0;
      let wonCount = 0;

      for (const d of deals) {
        totalDeals++;
        const amt = Number(d.amount || 0);
        totalValue += amt;
        if (!stages[d.pipeline_stage]) stages[d.pipeline_stage] = { count: 0, totalAmount: 0 };
        stages[d.pipeline_stage].count++;
        stages[d.pipeline_stage].totalAmount += amt;
        if (d.pipeline_stage === 'CLOSED_WON') {
          wonCount++;
          wonValue += amt;
        }
      }

      const summary: PipelineSummary = {
        stages,
        totalDeals,
        totalValue,
        wonValue,
        wonCount,
        winRate: totalDeals > 0 ? Math.round((wonCount / totalDeals) * 100) : 0,
      };
      return { data: summary as unknown as T, isFallback: true };
    }

    // /api/v1/crm/deals
    if (endpoint.includes('/api/v1/crm/deals')) {
      let deals: Deal[] = JSON.parse(localStorage.getItem(this.fallbackDealsKey) || '[]');

      if (method === 'GET') {
        return { data: { total: deals.length, limit: 50, offset: 0, deals } as unknown as T, isFallback: true };
      }

      if (method === 'POST') {
        const body = options.body ? JSON.parse(options.body as string) : {};
        const newDeal: Deal = {
          id: 'deal_' + Date.now(),
          org_id: 'org_default',
          title: body.title,
          contact_id: body.contactId || null,
          pipeline_stage: body.pipelineStage || 'QUALIFICATION',
          amount: Number(body.amount || 0),
          currency: body.currency || 'INR',
          probability: Number(body.probability || 20),
          expected_close_date: body.expectedCloseDate || null,
          notes: body.notes || null,
          custom_fields: body.customFields || {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        deals.unshift(newDeal);
        localStorage.setItem(this.fallbackDealsKey, JSON.stringify(deals));
        return { data: newDeal as unknown as T, isFallback: true };
      }

      if (method === 'PATCH' && endpoint.includes('/stage')) {
        const parts = endpoint.split('/');
        const id = parts[parts.length - 2];
        const body = options.body ? JSON.parse(options.body as string) : {};
        deals = deals.map((d) => (d.id === id ? { ...d, pipeline_stage: body.stage, updated_at: new Date().toISOString() } : d));
        localStorage.setItem(this.fallbackDealsKey, JSON.stringify(deals));
        const updated = deals.find((d) => d.id === id);
        return { data: updated as unknown as T, isFallback: true };
      }

      if (endpoint.includes('/convert-to-invoice') && method === 'POST') {
        const parts = endpoint.split('/');
        const id = parts[parts.length - 2];
        deals = deals.map((d) => (d.id === id ? { ...d, pipeline_stage: 'CLOSED_WON', updated_at: new Date().toISOString() } : d));
        localStorage.setItem(this.fallbackDealsKey, JSON.stringify(deals));
        const updated = deals.find((d) => d.id === id) || deals[0];
        const invoice = {
          id: 'inv_' + Date.now(),
          invoice_number: `INV-2026-${Date.now().toString().slice(-4)}`,
          customer_name: updated.title,
          total_amount: updated.amount,
          status: 'ISSUED',
          source_module: 'crm',
          source_ref_id: id,
          created_at: new Date().toISOString(),
        };
        return { data: { deal: updated, invoice } as unknown as T, isFallback: true };
      }

      if (method === 'PUT') {
        const parts = endpoint.split('/');
        const id = parts[parts.length - 1];
        const body = options.body ? JSON.parse(options.body as string) : {};
        deals = deals.map((d) => (d.id === id ? { ...d, ...body, updated_at: new Date().toISOString() } : d));
        localStorage.setItem(this.fallbackDealsKey, JSON.stringify(deals));
        const updated = deals.find((d) => d.id === id);
        return { data: updated as unknown as T, isFallback: true };
      }

      if (method === 'DELETE') {
        const parts = endpoint.split('/');
        const id = parts[parts.length - 1];
        deals = deals.filter((d) => d.id !== id);
        localStorage.setItem(this.fallbackDealsKey, JSON.stringify(deals));
        return { data: { success: true } as unknown as T, isFallback: true };
      }
    }

    // /api/v1/desk/tickets
    if (endpoint.includes('/api/v1/desk/tickets')) {
      let tickets: DeskTicket[] = JSON.parse(localStorage.getItem(this.fallbackTicketsKey) || '[]');

      if (method === 'GET') {
        return { data: { total: tickets.length, tickets } as unknown as T, isFallback: true };
      }

      if (method === 'POST') {
        const body = options.body ? JSON.parse(options.body as string) : {};
        const newTicket: DeskTicket = {
          id: 'tkt_' + Date.now(),
          org_id: 'org_default',
          creator_id: 'usr_default',
          subject: body.subject,
          description: body.description || null,
          priority: body.priority || 'MEDIUM',
          status: 'OPEN',
          is_escalated: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          sla: {
            slaHours: 24,
            slaDueAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
            isBreached: false,
            hoursRemaining: 24,
          },
        };
        tickets.unshift(newTicket);
        localStorage.setItem(this.fallbackTicketsKey, JSON.stringify(tickets));
        return { data: newTicket as unknown as T, isFallback: true };
      }
    }

    throw new Error(`Endpoint fallback not configured: ${endpoint}`);
  }

  // Public SDK methods
  public async login(
    email: string,
    password: string
  ): Promise<AuthLoginResponse['data']> {
    const res = await this.request<AuthLoginResponse['data']>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    this.setTokens(res.data.tokens?.accessToken, res.data.tokens?.refreshToken);
    return res.data;
  }

  public async getMe(): Promise<User> {
    const res = await this.request<User>('/api/v1/auth/me', { method: 'GET' });
    return res.data;
  }

  public async listContacts(
    paramsOrLimit?: {
      search?: string;
      status?: string;
      city?: string;
      assignedTo?: string;
      limit?: number;
      offset?: number;
    } | number,
    offsetArg = 0
  ): Promise<{ total: number; limit: number; offset: number; contacts: Contact[] }> {
    const q = new URLSearchParams();
    if (typeof paramsOrLimit === 'number') {
      q.set('limit', String(paramsOrLimit));
      q.set('offset', String(offsetArg));
    } else if (paramsOrLimit) {
      if (paramsOrLimit.search) q.set('search', paramsOrLimit.search);
      if (paramsOrLimit.status && paramsOrLimit.status !== 'ALL') q.set('status', paramsOrLimit.status);
      if (paramsOrLimit.city && paramsOrLimit.city !== 'ALL') q.set('city', paramsOrLimit.city);
      if (paramsOrLimit.assignedTo && paramsOrLimit.assignedTo !== 'ALL') q.set('assignedTo', paramsOrLimit.assignedTo);
      q.set('limit', String(paramsOrLimit.limit || 50));
      q.set('offset', String(paramsOrLimit.offset || 0));
    } else {
      q.set('limit', '50');
      q.set('offset', '0');
    }

    const res = await this.request<{
      total: number;
      limit: number;
      offset: number;
      contacts: Contact[];
    }>(`/api/v1/crm/contacts?${q.toString()}`, {
      method: 'GET',
    });
    return res.data;
  }

  public async getContact(id: string): Promise<Contact> {
    const res = await this.request<Contact>(`/api/v1/crm/contacts/${id}`, {
      method: 'GET',
    });
    return res.data;
  }

  public async bridgeCallContact(
    contactId: string,
    agentPhone?: string,
    greeting?: string
  ): Promise<{ success: boolean; message: string; data?: any }> {
    const res = await this.request<{ success: boolean; message: string; data?: any }>(
      `/api/v1/crm/contacts/${contactId}/bridge-call`,
      {
        method: 'POST',
        body: JSON.stringify({ agentPhone, greeting, record: true }),
      }
    );
    return res.data;
  }

  public async callContact(
    contactId: string,
    sayText?: string
  ): Promise<{ success: boolean; message: string; data?: any }> {
    const res = await this.request<{ success: boolean; message: string; data?: any }>(
      `/api/v1/crm/contacts/${contactId}/call`,
      {
        method: 'POST',
        body: JSON.stringify({ sayText }),
      }
    );
    return res.data;
  }

  public async sendWhatsApp(
    contactId: string,
    message: string,
    templateName?: string
  ): Promise<{ success: boolean; message: string; data?: any }> {
    const res = await this.request<{ success: boolean; message: string; data?: any }>(
      `/api/v1/crm/contacts/${contactId}/whatsapp`,
      {
        method: 'POST',
        body: JSON.stringify({ message, templateName }),
      }
    );
    return res.data;
  }

  public async listActivities(
    contactId: string,
    limit = 50,
    offset = 0
  ): Promise<{ total: number; limit: number; offset: number; activities: CrmActivity[] }> {
    const res = await this.request<{
      total: number;
      limit: number;
      offset: number;
      activities: CrmActivity[];
    }>(`/api/v1/crm/contacts/${contactId}/activities?limit=${limit}&offset=${offset}`, {
      method: 'GET',
    });
    return res.data;
  }

  public async createActivity(
    contactId: string,
    input: { title: string; description?: string; activityType?: string; dealId?: string }
  ): Promise<CrmActivity> {
    const res = await this.request<CrmActivity>(`/api/v1/crm/contacts/${contactId}/activities`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  }

  public async getProfile360(id: string): Promise<Profile360Result> {
    const res = await this.request<Profile360Result>(`/api/v1/crm/contacts/${id}/profile-360`, {
      method: 'GET',
    });
    return res.data;
  }

  public async bulkImportContacts(contacts: CreateContactInput[]): Promise<{ importedCount: number; contacts: Contact[] }> {
    const res = await this.request<{ importedCount: number; contacts: Contact[] }>('/api/v1/crm/contacts/bulk', {
      method: 'POST',
      body: JSON.stringify({ contacts }),
    });
    return res.data;
  }

  public async createContact(input: CreateContactInput): Promise<Contact> {
    const res = await this.request<Contact>('/api/v1/crm/contacts', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  }

  public async updateContact(
    id: string,
    input: UpdateContactInput
  ): Promise<Contact> {
    const res = await this.request<Contact>(`/api/v1/crm/contacts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  }

  public async deleteContact(id: string): Promise<{ success: boolean }> {
    const res = await this.request<{ success: boolean }>(
      `/api/v1/crm/contacts/${id}`,
      { method: 'DELETE' }
    );
    return res.data;
  }

  public async analyzeLead(
    leadText: string,
    notes?: string
  ): Promise<AiAnalysisResult> {
    const res = await this.request<AiAnalysisResult>('/api/v1/ai/analyze-lead', {
      method: 'POST',
      body: JSON.stringify({ leadText, notes }),
    });
    return res.data;
  }

  // --------------------------------------------------------------------------
  // Deals Pipeline SDK
  // --------------------------------------------------------------------------
  public async listDeals(stage?: string): Promise<{ total: number; deals: Deal[] }> {
    const query = stage && stage !== 'ALL' ? `?stage=${stage}` : '';
    const res = await this.request<{ total: number; limit: number; offset: number; deals: Deal[] }>(
      `/api/v1/crm/deals${query}`,
      { method: 'GET' }
    );
    return { total: res.data.total, deals: res.data.deals };
  }

  public async getDealSummary(): Promise<PipelineSummary> {
    const res = await this.request<PipelineSummary>('/api/v1/crm/deals/summary', { method: 'GET' });
    return res.data;
  }

  public async createDeal(input: CreateDealInput): Promise<Deal> {
    const res = await this.request<Deal>('/api/v1/crm/deals', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  }

  public async updateDealStage(id: string, stage: DealStage): Promise<Deal> {
    const res = await this.request<Deal>(`/api/v1/crm/deals/${id}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stage }),
    });
    return res.data;
  }

  public async updateDeal(id: string, input: UpdateDealInput): Promise<Deal> {
    const res = await this.request<Deal>(`/api/v1/crm/deals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  }

  public async convertDealToInvoice(id: string): Promise<{ deal: Deal; invoice: any }> {
    const res = await this.request<{ message: string; deal: Deal; invoice: any }>(`/api/v1/crm/deals/${id}/convert-to-invoice`, {
      method: 'POST',
    });
    return { deal: res.data.deal, invoice: res.data.invoice };
  }

  public async deleteDeal(id: string): Promise<{ success: boolean }> {
    const res = await this.request<{ success: boolean }>(`/api/v1/crm/deals/${id}`, {
      method: 'DELETE',
    });
    return res.data;
  }

  // --------------------------------------------------------------------------
  // Desk & SLA Support SDK
  // --------------------------------------------------------------------------
  public async listTickets(status?: string, priority?: string, sla?: string): Promise<{ total: number; tickets: DeskTicket[] }> {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.set('status', status);
    if (priority && priority !== 'ALL') params.set('priority', priority);
    if (sla) params.set('sla', sla);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await this.request<{ total: number; tickets: DeskTicket[] }>(`/api/v1/desk/tickets${query}`, {
      method: 'GET',
    });
    return res.data;
  }

  public async createTicket(input: CreateTicketInput): Promise<DeskTicket> {
    const res = await this.request<DeskTicket>('/api/v1/desk/tickets', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  }

  public async updateTicketStatus(id: string, status: TicketStatus, assignedTo?: string): Promise<DeskTicket> {
    const res = await this.request<DeskTicket>(`/api/v1/desk/tickets/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, assignedTo }),
    });
    return res.data;
  }

  public async escalateTicket(id: string): Promise<DeskTicket> {
    const res = await this.request<DeskTicket>(`/api/v1/desk/tickets/${id}/escalate`, {
      method: 'PATCH',
    });
    return res.data;
  }

  public async listTicketMessages(id: string): Promise<{ total: number; messages: TicketMessage[] }> {
    const res = await this.request<{ total: number; messages: TicketMessage[] }>(`/api/v1/desk/tickets/${id}/messages`, {
      method: 'GET',
    });
    return res.data;
  }

  public async createTicketMessage(id: string, message: string, isInternal = false): Promise<TicketMessage> {
    const res = await this.request<TicketMessage>(`/api/v1/desk/tickets/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message, isInternal }),
    });
    return res.data;
  }
}

export const apiClient = new NasvenApiClient();
