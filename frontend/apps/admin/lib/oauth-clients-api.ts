import { adminFetch } from './admin-api';

const ENDPOINT = '/api/v1/admin/auth/oauth/clients';

export interface OAuthClient {
  client_id: string;
  name: string;
  redirect_uris: string[];
  is_public: boolean;
  is_active: boolean;
  created_at: string;
}

export interface CreateOAuthClient {
  name: string;
  redirectUris: string[];
  isPublic: boolean;
}

export interface CreatedOAuthClient extends CreateOAuthClient {
  clientId: string;
  clientSecret: string | null;
}

export class OAuthClientValidationError extends Error {
  constructor(readonly field: 'name' | 'redirects', message: string, readonly rowIndex?: number) { super(message); }
}

/** Match registration validation; the API remains the authoritative validator. */
export function parseOAuthClient(name: string, redirects: string | string[], isPublic: boolean): CreateOAuthClient {
  name = name.trim();
  if (name.length < 2 || name.length > 120) throw new OAuthClientValidationError('name', 'नाम 2 से 120 अक्षरों का होना चाहिए।');
  const redirectUris = Array.isArray(redirects) ? redirects.map(uri => uri.trim()) : redirects.split(/\r?\n/).map(uri => uri.trim()).filter(Boolean);
  if (!redirectUris.length || redirectUris.length > 10) throw new OAuthClientValidationError('redirects', '1 से 10 redirect URI दर्ज करें।');
  for (const [index, uri] of redirectUris.entries()) {
    let url: URL;
    try { url = new URL(uri); } catch { throw new OAuthClientValidationError('redirects', 'हर redirect URI एक पूर्ण URL होना चाहिए।', index); }
    if (uri.length > 512 || url.hash || (url.protocol !== 'https:' &&
        !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname)))) {
      throw new OAuthClientValidationError('redirects', 'Redirect URI: HTTPS आवश्यक है; केवल loopback पर HTTP अनुमत है। Fragment न दें (अधिकतम 512 अक्षर)।', index);
    }
  }
  return { name, redirectUris, isPublic };
}

async function request<T>(token: string, path = '', init: RequestInit = {}): Promise<T> {
  const res = await adminFetch(ENDPOINT + path, {
    ...init,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  }).catch(() => { throw new Error('OAuth client अनुरोध का परिणाम नहीं मिला। सूची रिफ्रेश करके स्थिति जाँचें।'); });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.success !== true || !body.data) {
    // Do not render arbitrary server response text or potentially sensitive payloads.
    if (res.status === 401 || res.status === 403) throw new Error('सुपरएडमिन अनुमति आवश्यक है।');
    if (body?.error?.code === 'invalid_redirect_uri') throw new OAuthClientValidationError('redirects', 'Redirect URI अमान्य है।');
    if (body?.error?.code === 'invalid_request') throw new OAuthClientValidationError('name', 'क्लाइंट विवरण अमान्य हैं।');
    throw new Error('OAuth client अनुरोध विफल हुआ। सूची रिफ्रेश करके स्थिति जाँचें।');
  }
  return body.data as T;
}

export const oauthClientsApi = {
  async list(token: string): Promise<OAuthClient[]> {
    const { clients } = await request<{ clients: OAuthClient[] }>(token);
    return clients.map(({ client_id, name, redirect_uris, is_public, is_active, created_at }) =>
      ({ client_id, name, redirect_uris: [...new Set(redirect_uris)], is_public, is_active, created_at }));
  },
  async create(token: string, data: CreateOAuthClient): Promise<CreatedOAuthClient> {
    const result = await request<CreatedOAuthClient>(token, '', { method: 'POST', body: JSON.stringify(data) });
    if (typeof result.clientId !== 'string' || !result.clientId || result.isPublic !== data.isPublic ||
        (data.isPublic ? result.clientSecret !== null : typeof result.clientSecret !== 'string' || !result.clientSecret)) {
      throw new Error('Client निर्माण का परिणाम अधूरा है। दोबारा बनाने से पहले सूची जाँचें।');
    }
    return result;
  },
  deactivate(token: string, clientId: string): Promise<{ clientId: string; deactivated: boolean }> {
    return request(token, '/' + encodeURIComponent(clientId), { method: 'DELETE' });
  },
};
