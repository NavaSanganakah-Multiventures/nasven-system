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
  oauthStatus?: string;
  hasOAuthClient?: boolean;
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

function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  return host.includes(':') && (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80'));
}

/** Mirrors backend safeIntegrationUrl: HTTPS everywhere, HTTP only on loopback,
 *  and no private/link-local hosts (the server enforces this too; checking here
 *  gives the user an inline error instead of a failed round-trip). */
export function isSafeIntegrationUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (isPrivateHostname(url.hostname) && !LOCAL_HOSTS.has(url.hostname)) return false;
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

export interface McpPreset {
  id: string;
  name: string;
  url?: string;
  note: string;
}

/** One-click starting points for well-known MCP servers. Presets only fill
 * the form; saving still goes through the encrypted MCP server flow. */
export const MCP_PRESETS: McpPreset[] = [
  {
    id: 'aws-knowledge',
    name: 'AWS Knowledge MCP (official)',
    url: 'https://knowledge-mcp.global.api.aws',
    note: 'AWS docs, code samples और API जानकारी — remote official server; URL सीधे MCP server में जोड़ें।',
  },
  {
    id: 'zoho-console',
    name: 'Zoho MCP Console',
    url: 'https://mcp.zoho.in',
    note: 'mcp.zoho.in पर अपना MCP server बनाकर generated URL (API key वाली) यहाँ MCP server में जोड़ें। URL को password जैसा रखें।',
  },
  {
    id: 'zoho-projects-direct',
    name: 'Zoho Projects MCP (IN, direct)',
    url: 'https://projects.zohomcp.in/mcp/message',
    note: 'Zoho Projects portal में MCP Access enable करके जोड़ें। Cowork का static-token client इस OAuth-आधारित endpoint को सीधे नहीं चला पाएगा — ऊपर वाला Zoho MCP console URL बेहतर है।',
  },
  {
    id: 'zoho-books-direct',
    name: 'Zoho Books MCP (IN, direct)',
    url: 'https://books.zohomcp.in/mcp/message',
    note: 'Zoho Books organization में MCP Access enable करके जोड़ें, फिर MCP panel से इस server पर "OAuth जोड़ें" दबाकर Zoho login से अनुमति दें (dynamic registration + PKCE)। इनवॉयस बनाना/भेजना जैसे tool तभी चलेंगे; Cowork में बिना पुष्टि के कोई write नहीं होगा।',
  },
  {
    id: 'aws-api-selfhosted',
    name: 'AWS API MCP (awslabs, self-hosted)',
    note: 'अपने मशीन/VPS पर uvx awslabs.aws-api-mcp-server@latest streamable-http mode में चलाएँ (AUTH_TYPE=oauth; no-auth केवल localhost), फिर उसका URL यहाँ जोड़ें।',
  },
];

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
