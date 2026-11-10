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
} from './types';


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

  constructor(baseUrl: string = DEFAULT_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    if (typeof window !== 'undefined') {
      this.accessToken = localStorage.getItem('nasven_access_token') || getCookie('nasven_access_token');
      this.refreshToken = localStorage.getItem('nasven_refresh_token');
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
          throw new Error(`HTTP error ${retriedResponse.status}`);
        }
        const json = await retriedResponse.json();
        return { data: json.data || json };
      }

      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }

      const json = await response.json();
      return { data: json.data !== undefined ? json.data : json };
    } catch (error) {
      // No silent fallback: if the VPS API is unreachable, the caller must know.
      const message = error instanceof Error ? error.message : 'Unknown transport error';
      throw new Error(`NASVEN API unavailable (${endpoint}): ${message}`);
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
    limit = 50,
    offset = 0
  ): Promise<{ total: number; limit: number; offset: number; contacts: Contact[] }> {
    const res = await this.request<{
      total: number;
      limit: number;
      offset: number;
      contacts: Contact[];
    }>(`/api/v1/crm/contacts?limit=${limit}&offset=${offset}`, {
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
