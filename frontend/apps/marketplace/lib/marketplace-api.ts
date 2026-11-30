/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Typed Client API Interface for NASVEN Sovereign Marketplace
 */

import type { Extension, InstalledExt } from '../components/ExtensionCard';
import type { ActivityLog } from '../components/ActivityLogsView';
import type { StatsData } from '../components/StatsOverview';
import type { UserProfile, OrgMembership } from './auth-context';

export interface MarketplaceLoginResponse {
  success?: boolean;
  data?: {
    user: UserProfile;
    tokens: { accessToken: string };
    activeOrgId?: string | null;
    memberships?: OrgMembership[];
  };
  error?: string | { message?: string; code?: string };
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'https://api.nasven.com';

export const TOKEN_KEY = 'nasven_access_token';
export const USER_KEY = 'nasven_user';
export const ORG_KEY = 'nasven_active_org_id';
export const MEMBERSHIPS_KEY = 'nasven_memberships';

export const FALLBACK_EXTENSIONS: Extension[] = [
  {
    id: 'c13867b3-85bb-4217-bc18-2e5535560934',
    slug: 'whatsapp-cloud',
    name: 'WhatsApp Cloud API (Meta)',
    category: 'MESSAGING',
    provider: 'META',
    description:
      'Official Meta WhatsApp Business Cloud API for high-volume automated customer conversations, templates, and 1-click CRM sync.',
    iconUrl: '/icons/whatsapp.svg',
    requiredFields: ['phoneNumberId', 'accessToken', 'businessAccountId', 'webhookVerifyToken'],
    isActive: true,
  },
  {
    id: 'e963b53f-4c56-4aa2-8e01-22941fa9dae2',
    slug: 'plivo-voice-sms',
    name: 'Plivo Telephony & Voice Calling',
    category: 'TELEPHONY',
    provider: 'PLIVO',
    description:
      'Enterprise Cloud Telephony with 1-Click CRM Voice Calling, Call Recording, IVR, and global carrier-grade SMS delivery.',
    iconUrl: '/icons/plivo.svg',
    requiredFields: ['authId', 'authToken', 'defaultCallerId'],
    isActive: true,
  },
  {
    id: 'a71829da-6b32-47ef-9a01-382910fa8bc4',
    slug: 'arattai-chat',
    name: 'Arattai Business Messaging',
    category: 'MESSAGING',
    provider: 'ZOHO',
    description:
      'Sovereign Indian instant messaging platform integration for student admissions, course notifications, and community broadcasts.',
    iconUrl: '/icons/arattai.svg',
    requiredFields: ['botToken', 'channelId', 'webhookSecret'],
    isActive: true,
  },
];

function getCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const hostname = window.location.hostname;
  if (hostname.endsWith('.nasven.com') || hostname === 'nasven.com') return '.nasven.com';
  return '';
}

export function getCookie(name: string): string | null {
  if (typeof window === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[2]) : null;
}

export function setCookie(name: string, value: string, days = 30): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const secureStr = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; expires=${expires}; SameSite=Lax${domainStr}${secureStr}`;
}

export function clearCookie(name: string): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainStr}`;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY) || getCookie(TOKEN_KEY);
}

export function getStoredOrgId(activeOrgId?: string | null): string | null {
  if (activeOrgId) return activeOrgId;
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ORG_KEY);
}

function authHeaders(orgId?: string | null, withJson = false): Record<string, string> {
  const token = getStoredToken();
  return {
    ...(withJson ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(orgId ? { 'x-org-id': orgId } : {}),
  };
}

export const marketplaceApi = {
  async login(
    email: string,
    password: string
  ): Promise<{ ok: boolean; json: MarketplaceLoginResponse }> {
    const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const json = (await res.json()) as MarketplaceLoginResponse;
    return { ok: res.ok && Boolean(json.success), json };
  },

  async fetchCatalog(): Promise<Extension[] | null> {
    const res = await fetch(`${API_BASE}/api/v1/marketplace/catalog`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.extensions?.length ? data.data.extensions : null;
  },

  async fetchInstalled(orgId: string): Promise<InstalledExt[] | null> {
    if (!getStoredToken() || !orgId) return null;
    const res = await fetch(`${API_BASE}/api/v1/marketplace/installed`, {
      headers: authHeaders(orgId),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.installed || [];
  },

  async fetchActivityLogs(orgId: string): Promise<ActivityLog[] | null> {
    if (!getStoredToken() || !orgId) return null;
    const res = await fetch(`${API_BASE}/api/v1/marketplace/activity-logs`, {
      headers: authHeaders(orgId),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.logs || [];
  },

  async fetchStats(orgId: string): Promise<StatsData | null> {
    if (!getStoredToken() || !orgId) return null;
    const res = await fetch(`${API_BASE}/api/v1/marketplace/stats`, {
      headers: authHeaders(orgId),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data || null;
  },

  async toggleExtension(slug: string, orgId: string, isEnabled: boolean): Promise<void> {
    await fetch(`${API_BASE}/api/v1/marketplace/toggle/${encodeURIComponent(slug)}`, {
      method: 'POST',
      headers: authHeaders(orgId, true),
      body: JSON.stringify({ isEnabled }),
    });
  },

  async installExtension(slug: string, orgId: string, config: Record<string, string>): Promise<void> {
    const res = await fetch(`${API_BASE}/api/v1/marketplace/install/${encodeURIComponent(slug)}`, {
      method: 'POST',
      headers: authHeaders(orgId, true),
      body: JSON.stringify({ config }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(
        data?.error?.message || data?.error || 'Failed to encrypt and store extension credentials'
      );
    }
  },

  async uninstallExtension(slug: string, orgId: string): Promise<void> {
    await fetch(`${API_BASE}/api/v1/marketplace/uninstall/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
      headers: authHeaders(orgId),
    });
  },
};
