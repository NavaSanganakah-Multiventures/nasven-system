/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Typed Client API Interface for Master Superadmin Console
 */

const BASE_URL = '/api/v1';
const AUTH_EVENT = 'nasven_admin_auth_event';

/**
 * Security review H3: the access token lives in memory only. The long-lived
 * refresh token is an HttpOnly cookie the API sets, so no script (ours, a
 * dependency, or an injected one) can read a session credential from storage.
 */
let adminAccessToken: string | null = null;

export function setAdminAccessToken(token: string | null): void {
  adminAccessToken = token;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_EVENT));
}

export function getAdminAccessToken(): string | null {
  return adminAccessToken;
}

/** Builds an Authorization header only when we actually hold a token. */
export function authHeaders(token?: string | null): Record<string, string> {
  const value = token || adminAccessToken;
  return value ? { Authorization: `Bearer ${value}` } : {};
}

let adminRefreshPromise: Promise<string | null> | null = null;

export async function refreshAdminToken(): Promise<string | null> {
  if (adminRefreshPromise) return adminRefreshPromise;
  adminRefreshPromise = (async () => {
    try {
      if (typeof window === 'undefined') return null;
      // No token in the body: the HttpOnly refresh cookie is the credential.
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => null);
      const newAccess = data?.data?.accessToken || data?.data?.tokens?.accessToken;
      if (res.ok && newAccess) {
        setAdminAccessToken(newAccess);
        return newAccess;
      }
      return null;
    } catch {
      return null;
    } finally {
      adminRefreshPromise = null;
    }
  })();
  return adminRefreshPromise;
}

async function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const reqInit: RequestInit = { credentials: 'include', ...init };
  let res = await fetch(url, reqInit);
  if (res.status === 401 && typeof window !== 'undefined') {
    const newToken = await refreshAdminToken();
    if (newToken) {
      const headers = new Headers(reqInit.headers || {});
      headers.set('Authorization', `Bearer ${newToken}`);
      reqInit.headers = headers;
      res = await fetch(url, reqInit);
    }
  }
  return res;
}

export interface AdminPlan {
  plan_id: string;
  name: string;
  slug: string;
  module_scope: string;
  description: string | null;
  price_monthly: number;
  price_yearly: number;
  currency: string;
  max_users: number;
  max_students: number;
  max_courses: number;
  max_storage_mb: number;
  features: Record<string, boolean>;
  is_active: boolean;
  is_public: boolean;
  sort_order: number;
  active_subscribers?: number;
}

export interface AdminTenant {
  id: string;
  name: string;
  slug: string;
  org_type: string;
  is_active: boolean;
  created_at: string;
  plan_id: string | null;
  subscription_status: string | null;
}

export interface AdminSmtpSettings {
  isConfigured: boolean;
  hasCustomSmtp: boolean;
  usingPlatformDefault: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  fromEmail?: string;
  fromName?: string;
  last_tested_at?: string;
  last_test_status?: string;
}

export interface MigrationItem {
  version: string;
  name: string;
  applied: boolean;
  appliedAt?: string;
  executionTimeMs?: number;
}

export interface MigrationStatusData {
  total: number;
  appliedCount: number;
  pendingCount: number;
  migrations: MigrationItem[];
}

export interface HostingDomain {
  id: string;
  domain: string;
  target_port: number;
  tls_mode: string;
  cert_path: string | null;
  key_path: string | null;
  notes: string | null;
  redirect_to: string | null;
  is_enabled: boolean;
  created_at?: string;
  updated_at?: string;
  hasCertificate?: boolean;
}

export interface HostingStatusData {
  totalDomains: number;
  enabledDomains: number;
  domainsWithCertificates: number;
  helperInstalled: boolean;
  lastStatus: any;
}

export interface AdminSession {
  id: string;
  userId: string;
  ipAddress: string;
  userAgent: string;
  deviceSummary: string;
  isCurrent: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface AdminAuditLog {
  id: string;
  orgId?: string;
  userId?: string;
  email: string;
  eventType: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  ipAddress: string;
  deviceSummary: string;
  metadata: any;
  createdAt: string;
}

export interface AdminIpPerimeterStatus {
  clientIp: string;
  isEnforced: boolean;
  allowedIps: string[];
  isCurrentIpAllowed: boolean;
  rescueKeyConfigured: boolean;
  mode: 'RESTRICTED' | 'PERMISSIVE';
}

export interface AdminIpTestResult {
  testIp: string;
  isAllowed: boolean;
  isEnforced: boolean;
  matchedRule: string;
}

export const adminApi = {
  /**
   * Server-truth identity check (review L4): the console must never decide
   * "am I superadmin" from a value the browser can edit.
   */
  async me(token?: string | null) {
    const res = await adminFetch(`${BASE_URL}/auth/me`, { headers: authHeaders(token) });
    return res.json();
  },

  async logout() {
    const res = await adminFetch(`${BASE_URL}/auth/logout`, { method: 'POST', headers: authHeaders() });
    setAdminAccessToken(null);
    return res.json().catch(() => ({ success: true }));
  },

  async login(email: string, password: string) {
    const res = await adminFetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const payload = await res.json().catch(() => null);
    const accessToken = payload?.data?.tokens?.accessToken || payload?.data?.accessToken;
    if (res.ok && accessToken) setAdminAccessToken(accessToken);
    return payload;
  },

  async verifyTwoFactor(twoFactorToken: string, code: string) {
    const res = await adminFetch(`${BASE_URL}/auth/2fa/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ twoFactorToken, code }),
    });
    return res.json();
  },

  async enableTwoFactor(token: string) {
    const res = await adminFetch(`${BASE_URL}/auth/2fa/enable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ method: 'EMAIL_OTP' }),
    });
    return res.json();
  },

  async disableTwoFactor(token: string, currentPassword: string) {
    const res = await adminFetch(`${BASE_URL}/auth/2fa/disable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword }),
    });
    return res.json();
  },

  async listPlans(token: string): Promise<{ success: boolean; data?: { plans: AdminPlan[]; total: number }; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/subscriptions/admin/plans`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async createPlan(token: string, payload: any) {
    const res = await adminFetch(`${BASE_URL}/subscriptions/admin/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async updatePlan(token: string, planId: string, payload: any) {
    const res = await adminFetch(`${BASE_URL}/subscriptions/admin/plans/${planId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async deletePlan(token: string, planId: string) {
    const res = await adminFetch(`${BASE_URL}/subscriptions/admin/plans/${planId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async assignPlan(token: string, payload: { orgId: string; planId: string; billingCycle: string }) {
    const res = await adminFetch(`${BASE_URL}/subscriptions/admin/subscriptions/assign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async listTenants(token: string): Promise<{ success: boolean; data?: { tenants: AdminTenant[]; total: number }; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/system/tenants`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async createTenant(
    token: string,
    payload: { name: string; orgType?: string; ownerEmail: string; ownerName: string; ownerPassword: string; ownerPhone?: string }
  ) {
    const res = await adminFetch(`${BASE_URL}/system/tenants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async listPendingTenants(token: string) {
    const res = await adminFetch(`${BASE_URL}/system/tenants/pending`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async verifyTenant(token: string, orgId: string) {
    const res = await adminFetch(`${BASE_URL}/system/tenants/${orgId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async rejectTenant(token: string, orgId: string, reason: string) {
    const res = await adminFetch(`${BASE_URL}/system/tenants/${orgId}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ reason }),
    });
    return res.json();
  },

  async getSmtpSettings(token: string): Promise<{ success: boolean; data?: AdminSmtpSettings; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/settings/smtp`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async saveSmtpSettings(token: string, payload: any) {
    const res = await adminFetch(`${BASE_URL}/settings/smtp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async testSmtpPing(token: string, targetEmail: string) {
    const res = await adminFetch(`${BASE_URL}/settings/smtp/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetEmail }),
    });
    return res.json();
  },

  async getMigrations(token?: string | null): Promise<{ success: boolean; data?: MigrationStatusData; error?: any }> {
    // Review L3: the status route now requires a superadmin token too.
    const res = await adminFetch(`${BASE_URL}/system/migrations/status`, { headers: authHeaders(token) });
    return res.json();
  },

  async applyMigrations(token?: string | null) {
    // Security review C2: the migration secret used to be compiled into this
    // bundle. The superadmin JWT (HttpOnly cookie or Bearer) is the credential.
    const res = await adminFetch(`${BASE_URL}/system/migrations/apply`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return res.json();
  },

  // --- Sovereign Hosting Panel ---

  async listHostingDomains(token: string): Promise<{ success: boolean; data?: { domains: HostingDomain[]; total: number }; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/hosting/domains`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async addHostingDomain(token: string, payload: { domain: string; targetPort: number; notes?: string; redirectTo?: string }) {
    const res = await adminFetch(`${BASE_URL}/hosting/domains`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async updateHostingDomain(token: string, id: string, payload: any) {
    const res = await adminFetch(`${BASE_URL}/hosting/domains/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async deleteHostingDomain(token: string, id: string) {
    const res = await adminFetch(`${BASE_URL}/hosting/domains/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    return res.json();
  },

  async uploadHostingCertificate(token: string, id: string, certPem: string, keyPem: string) {
    const res = await adminFetch(`${BASE_URL}/hosting/domains/${id}/certificate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ certPem, keyPem }),
    });
    return res.json();
  },

  async applyHostingConfig(token: string) {
    const res = await adminFetch(`${BASE_URL}/hosting/apply`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    return res.json();
  },

  async getHostingStatus(token: string): Promise<{ success: boolean; data?: HostingStatusData; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/hosting/status`, { headers: { Authorization: `Bearer ${token}` } });
    return res.json();
  },

  async getHostingCaddyfile(token: string): Promise<{ success: boolean; data?: { caddyfile: string }; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/hosting/caddyfile`, { headers: { Authorization: `Bearer ${token}` } });
    return res.json();
  },

  async resendTwoFactor(twoFactorToken: string) {
    const res = await adminFetch(`${BASE_URL}/auth/2fa/resend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ twoFactorToken }),
    });
    return res.json();
  },

  async getActiveSessions(token: string): Promise<{ success: boolean; data?: { total: number; sessions: AdminSession[] }; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/auth/sessions`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async revokeSession(token: string, sessionId: string) {
    const res = await adminFetch(`${BASE_URL}/auth/sessions/${sessionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async revokeOtherSessions(token: string) {
    const res = await adminFetch(`${BASE_URL}/auth/sessions/revoke-others`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async getSecurityAuditLogs(token: string, limit: number = 50): Promise<{ success: boolean; data?: { logs: AdminAuditLog[]; count: number }; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/auth/security/audit-logs?limit=${limit}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async changePassword(token: string, currentPassword: string, newPassword: string) {
    const res = await adminFetch(`${BASE_URL}/auth/security/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return res.json();
  },

  async toggleTwoFactor(token: string, enable: boolean, currentPassword: string) {
    const res = await adminFetch(`${BASE_URL}/auth/security/toggle-2fa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enable, currentPassword }),
    });
    return res.json();
  },

  async getIpPerimeter(token: string): Promise<{ success: boolean; data?: AdminIpPerimeterStatus; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/auth/security/ip-perimeter`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async testIp(token: string, ip: string): Promise<{ success: boolean; data?: AdminIpTestResult; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/auth/security/test-ip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ip }),
    });
    return res.json();
  },
};
