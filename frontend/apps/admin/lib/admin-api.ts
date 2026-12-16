/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Typed Client API Interface for Master Superadmin Console
 */

import { markAdminSessionExpired, setAdminSession } from './use-admin-session';
import { deviceHeaders } from './device-id';

const BASE_URL = '/api/v1';
// Admin auth lives on its own server-side-gated API; every other admin call
// keeps using the shared gateway.
const AUTH_BASE_URL = '/api/v1/admin/auth';

let adminRefreshPromise: Promise<string | null> | null = null;

export async function refreshAdminToken(): Promise<string | null> {
  if (adminRefreshPromise) return adminRefreshPromise;
  adminRefreshPromise = (async () => {
    try {
      if (typeof window === 'undefined') return null;
      const hadAccess = Boolean(localStorage.getItem('nasven_admin_token'));
      // Refresh token lives in the HttpOnly admin cookie (audit phase 2) —
      // no localStorage read needed. A legacy localStorage refresh token from
      // a pre-migration session is sent once as body fallback, then dropped
      // (the response re-issues it as the HttpOnly cookie).
      const legacyRefreshToken = localStorage.getItem('nasven_admin_refresh_token');
      const res = await fetch(`${AUTH_BASE_URL}/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...deviceHeaders() },
        body: JSON.stringify(legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {}),
      });
      const data = await res.json().catch(() => null);
      const newAccess = data?.data?.accessToken;
      if (res.ok && newAccess) {
        localStorage.setItem('nasven_admin_token', newAccess);
        localStorage.removeItem('nasven_admin_refresh_token');
        window.dispatchEvent(new Event('nasven_admin_auth_event'));
        return newAccess;
      }
      // 400/401/403 means the refresh token is dead (expired, revoked, or the
      // account changed). A network error is left alone: it is not a logout.
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        if (hadAccess) markAdminSessionExpired();
        setAdminSession(null, null);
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

export async function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  // Device identity on every admin call so sessions created/rotated here are
  // tagged in the logged-in devices list (existing explicit headers win).
  const headers = new Headers(init.headers || undefined);
  for (const [name, value] of Object.entries(deviceHeaders())) {
    if (!headers.has(name)) headers.set(name, value);
  }
  const reqInit: RequestInit = { credentials: 'include', ...init, headers };
  let res = await fetch(url, reqInit);
  // Credential-checking endpoints answer 401 for a wrong password/OTP;
  // refreshing there would turn a typo into a logout (and a second
  // lockout failure). reauthenticate is one too. Protected /auth/* routes
  // (sessions, security, audit) must still refresh.
  const isCredentialCheck = /\/(auth\/login|auth\/2fa\/verify|auth\/2fa\/resend|auth\/security\/reauthenticate)(\?|$)/.test(url);
  if (res.status === 401 && typeof window !== 'undefined' && !isCredentialCheck) {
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
  async login(email: string, password: string) {
    const res = await adminFetch(`${AUTH_BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return res.json();
  },

  async verifyTwoFactor(twoFactorToken: string, code: string) {
    const res = await adminFetch(`${AUTH_BASE_URL}/2fa/verify`, {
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

  async listTenants(
    token: string,
    opts?: { q?: string; includeTest?: boolean; onlyTest?: boolean; limit?: number; offset?: number }
  ): Promise<{ success: boolean; data?: { tenants: AdminTenant[]; total: number; limit?: number; offset?: number }; error?: any }> {
    const params = new URLSearchParams();
    if (opts?.q) params.set('q', opts.q);
    if (opts?.includeTest) params.set('includeTest', 'true');
    if (opts?.onlyTest) params.set('onlyTest', 'true');
    if (opts?.limit) params.set('limit', String(opts.limit));
    if (opts?.offset) params.set('offset', String(opts.offset));
    const query = params.toString();
    const res = await adminFetch(`${BASE_URL}/system/tenants${query ? `?${query}` : ''}`, {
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

  async getMigrations(token?: string): Promise<{ success: boolean; data?: MigrationStatusData; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/system/migrations/status`, {
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    });
    return res.json();
  },

  async applyMigrations(token: string) {
    const res = await adminFetch(`${BASE_URL}/system/migrations/apply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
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
    const res = await adminFetch(`${AUTH_BASE_URL}/2fa/resend`, {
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

  async reauthenticate(token: string, password: string) {
    const res = await adminFetch(`${BASE_URL}/auth/security/reauthenticate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password }),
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

  async getPaymentsOverview(token: string): Promise<{ success: boolean; data?: AdminPaymentsOverview; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/payments/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async syncRazorpayPlans(token: string): Promise<{ success: boolean; data?: { pushed: number; pulled: number; updated: number; skipped: number; errors: string[] }; error?: any }> {
    const res = await adminFetch(`${BASE_URL}/payments/admin/plans/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },
};

export interface AdminPaymentsOverview {
  gateways: { razorpay: boolean; zoho: boolean; zohoEnv: string };
  razorpayPlans: Array<{
    plan_code: string;
    name: string;
    amount_paise: number | string;
    currency: string;
    period: string;
    interval_count: number;
    razorpay_plan_id: string | null;
    status: string;
    synced_at: string | null;
  }>;
  subscriptions: Array<{
    id: string;
    email: string | null;
    plan_code: string;
    status: string;
    gateway: string;
    current_end: string | null;
    cancel_at_period_end: boolean;
    created_at: string;
  }>;
}
