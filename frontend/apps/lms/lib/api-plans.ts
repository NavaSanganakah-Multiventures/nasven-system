// Subscription APIs — public plans catalog, my entitlements, subscribe/upgrade.

import { withRefresh, parseResult, networkError } from './api-client';

export interface PlanRow {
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
}

export interface EntitlementsData {
  planName: string;
  planSlug: string;
  status: string;
  currentPeriodEnd: string | null;
  effectiveFeatures: string[];
  quotas: {
    students: { used: number; max: number; unlimited: boolean };
    courses: { used: number; max: number; unlimited: boolean };
  };
}

export const subscriptionAPI = {
  getPlans: async (): Promise<{ success: boolean; data?: PlanRow[]; message?: string }> => {
    try {
      const res = await withRefresh('/subscriptions/plans');
      const result = await parseResult(res, 'प्लान लोड नहीं हुए।');
      if (result.success) return { success: true, data: result.data?.plans || [] };
      return result;
    } catch {
      return networkError();
    }
  },

  getEntitlements: async (): Promise<{ success: boolean; data?: EntitlementsData; message?: string }> => {
    try {
      const res = await withRefresh('/subscriptions/my-entitlements');
      const result = await parseResult(res, 'आपके प्लान की जानकारी लोड नहीं हुई।');
      if (result.success) return { success: true, data: result.data };
      return result;
    } catch {
      return networkError();
    }
  },

  subscribe: async (planSlug: string, billingCycle: 'MONTHLY' | 'YEARLY' = 'MONTHLY') => {
    try {
      const res = await withRefresh('/subscriptions/subscribe', {
        method: 'POST',
        body: JSON.stringify({ planSlug, billingCycle }),
      });
      return parseResult(res, 'सब्सक्रिप्शन विफल रहा।');
    } catch {
      return networkError();
    }
  },
};