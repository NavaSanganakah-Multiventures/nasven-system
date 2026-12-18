// NASVEN Cowork — MCP सर्वर, कस्टम API और दस्तावेज़ स्रोत UI मेटाडेटा।
// गोपनीय मान (authValue) कभी सूची में नहीं — केवल mask दिखता है।

import {
  fetchWithTimeout,
  getAccessToken,
  getCoreApiBaseUrl,
  notifySessionExpired,
} from './api-client';

export interface McpServerView {
  id: string;
  kind: 'mcp';
  name: string;
  transport: string;
  url: string;
  authHeaderName: string | null;
  authValueMasked: string;
  enabled: boolean;
  lastStatus: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomApiView {
  id: string;
  kind: 'custom_api';
  name: string;
  url: string;
  httpMethod: string;
  authType: 'none' | 'bearer' | 'header' | 'query';
  authKeyName: string | null;
  authValueMasked: string;
  documentsPath: string;
  enabled: boolean;
  lastStatus: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationsData {
  mcpServers: McpServerView[];
  customApis: CustomApiView[];
}

export interface McpToolView {
  name: string;
  description?: string;
}

export type DocSource = 'manual' | 'url' | 'custom_api' | 'mcp' | 'zoho' | 'connector';

export const DOC_SOURCE_OPTIONS: Array<{ id: DocSource; label: string }> = [
  { id: 'manual', label: 'स्वयं लिखें' },
  { id: 'url', label: 'URL से लाएँ' },
  { id: 'custom_api', label: 'कस्टम API से' },
  { id: 'mcp', label: 'MCP टूल से' },
  { id: 'zoho', label: 'ज़ोहो इनवॉइस से' },
  { id: 'connector', label: 'कनेक्टर से' },
];

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/** Mirrors backend safeIntegrationUrl: HTTPS everywhere, HTTP only on loopback. */
export function isSafeIntegrationUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
}

export function integrationStatusLabel(status: string | null | undefined): string {
  if (status === 'ok') return 'जाँच सफल';
  if (status === 'error') return 'जाँच विफल';
  return 'अभी जाँचा नहीं';
}

export function docSourceLabel(source: string | null | undefined): string {
  switch (source) {
    case 'url':
      return 'URL';
    case 'custom_api':
      return 'कस्टम API';
    case 'mcp':
      return 'MCP';
    case 'zoho':
      return 'ज़ोहो';
    case 'connector':
      return 'कनेक्टर';
    case 'connector':
      return 'कनेक्टर';
    default:
      return 'स्वयं लिखा';
  }
}

export function docSourceTone(source: string | null | undefined): 'ok' | 'muted' {
  return !source || source === 'manual' ? 'muted' : 'ok';
}

export function authTypeLabel(authType: string): string {
  switch (authType) {
    case 'bearer':
      return 'Bearer टोकन';
    case 'header':
      return 'कस्टम हेडर';
    case 'query':
      return 'क्वेरी पैरामीटर';
    default:
      return 'कोई नहीं';
  }
}

export async function callIntegrations<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const res = await fetchWithTimeout(
    `${getCoreApiBaseUrl()}/cowork${path}`,
    {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...((init.headers as Record<string, string> | undefined) ?? {}),
      },
    },
    45000
  );
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  } | null;
  if (res.status === 401) {
    notifySessionExpired();
    throw new Error('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return data.data as T;
}
