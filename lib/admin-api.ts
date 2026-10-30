/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Typed Client API Interface for Master Superadmin Console
 */

const BASE_URL = '/api/v1';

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

export const adminApi = {
  async login(email: string, password: string) {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return res.json();
  },

  async listPlans(token: string): Promise<{ success: boolean; data?: { plans: AdminPlan[]; total: number }; error?: any }> {
    const res = await fetch(`${BASE_URL}/subscriptions/admin/plans`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async createPlan(token: string, payload: any) {
    const res = await fetch(`${BASE_URL}/subscriptions/admin/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async updatePlan(token: string, planId: string, payload: any) {
    const res = await fetch(`${BASE_URL}/subscriptions/admin/plans/${planId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async deletePlan(token: string, planId: string) {
    const res = await fetch(`${BASE_URL}/subscriptions/admin/plans/${planId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async assignPlan(token: string, payload: { orgId: string; planId: string; billingCycle: string }) {
    const res = await fetch(`${BASE_URL}/subscriptions/admin/subscriptions/assign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async listTenants(token: string): Promise<{ success: boolean; data?: { tenants: AdminTenant[]; total: number }; error?: any }> {
    const res = await fetch(`${BASE_URL}/system/tenants`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async getSmtpSettings(token: string): Promise<{ success: boolean; data?: AdminSmtpSettings; error?: any }> {
    const res = await fetch(`${BASE_URL}/settings/smtp`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async saveSmtpSettings(token: string, payload: any) {
    const res = await fetch(`${BASE_URL}/settings/smtp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async testSmtpPing(token: string, targetEmail: string) {
    const res = await fetch(`${BASE_URL}/settings/smtp/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetEmail }),
    });
    return res.json();
  },

  async getMigrations(): Promise<{ success: boolean; data?: MigrationStatusData; error?: any }> {
    const res = await fetch(`${BASE_URL}/system/migrations/status`);
    return res.json();
  },

  async applyMigrations(token: string) {
    const res = await fetch(`${BASE_URL}/system/migrations/apply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'X-Migration-Secret': 'nasven-migration-secure-key-2026' },
    });
    return res.json();
  },
};
