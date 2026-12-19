/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * MCP OAuth 2.1 client helpers (RFC 9728 discovery, RFC 8414 AS metadata,
 * RFC 7591 dynamic registration, PKCE S256). Pure HTTP helpers —
 * persistence lives in cowork-mcp-oauth-store.ts.
 */

import crypto from 'node:crypto';
import { CoworkError } from './cowork.types';
import { safeIntegrationUrl } from './cowork-integration-secrets';
import { assertPublicFetchUrl } from './cowork-document-ssrf';

const TIMEOUT_MS = 15000;
const MAX_BODY_BYTES = 1_000_000;

export interface McpOAuthDiscovery {
  authorizationEndpoint: string;
  tokenEndpoint: string;
  registrationEndpoint?: string;
  tokenAuthMethods: string[];
  scopes: string[];
  resource?: string;
}

export interface McpOAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  scope?: string;
}

export function pkceChallenge(verifier: string): string {
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}

export function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = crypto.randomBytes(32).toString('base64url');
  return { verifier, challenge: pkceChallenge(verifier) };
}

/** Candidate well-known URLs: RFC 9728 path-inserted PRM first, origin root second. */
export function discoveryUrls(serverUrl: string): {
  prmUrls: string[];
  asMetadataUrls: (asBase: string) => string[];
} {
  const url = new URL(safeIntegrationUrl(serverUrl));
  const path = url.pathname.replace(/\/+$/, '');
  const prmUrls = [
    ...new Set([`${url.origin}/.well-known/oauth-protected-resource${path}`, `${url.origin}/.well-known/oauth-protected-resource`]),
  ];
  return {
    prmUrls,
    asMetadataUrls: (asBase: string) => {
      const base = asBase.replace(/\/+$/, '');
      return [`${base}/.well-known/oauth-authorization-server`, `${base}/.well-known/openid-configuration`];
    },
  };
}

function asString(v: unknown): string | undefined {
  return typeof v === 'string' && v ? v : undefined;
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? (v.filter((x) => typeof x === 'string') as string[]) : [];
}

async function fetchJson(url: string, init: RequestInit): Promise<{ status: number; data: Record<string, unknown> | null }> {
  // Discovered OAuth URLs come from the MCP server's own metadata: validate
  // them like user URLs (HTTPS, no private/metadata hosts, DNS answers) so a
  // malicious server cannot point our fetch at internal addresses (SSRF).
  const safeUrl = await assertPublicFetchUrl(url);
  let res: Response;
  try {
    res = await fetch(safeUrl, { ...init, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'OAuth server se sampark nahi ho paya');
  }
  const text = await res.text().catch(() => '');
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'OAuth उत्तर बहुत बड़ा है');
  }
  let data: Record<string, unknown> | null = null;
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

export async function discoverMcpOAuth(serverUrl: string): Promise<McpOAuthDiscovery> {
  const { prmUrls, asMetadataUrls } = discoveryUrls(serverUrl);
  let prm: Record<string, unknown> | null = null;
  for (const url of prmUrls) {
    try {
      const r = await fetchJson(url, { method: 'GET', headers: { Accept: 'application/json' } });
      if (r.status >= 200 && r.status < 300 && r.data) { prm = r.data; break; }
    } catch {
      /* try next candidate */
    }
  }
  const servers = asStringArray(prm?.authorization_servers);
  const asBase = (servers[0] ?? new URL(safeIntegrationUrl(serverUrl)).origin).replace(/\/+$/, '');
  let meta: Record<string, unknown> | null = null;
  for (const url of asMetadataUrls(asBase)) {
    try {
      const r = await fetchJson(url, { method: 'GET', headers: { Accept: 'application/json' } });
      if (r.status >= 200 && r.status < 300 && r.data) { meta = r.data; break; }
    } catch {
      /* try next candidate */
    }
  }
  const prmScopes = asStringArray(prm?.scopes_supported);
  const resource = asString(prm?.resource);
  if (!meta) {
    return {
      authorizationEndpoint: `${asBase}/oauth/v2/auth`,
      tokenEndpoint: `${asBase}/oauth/v2/token`,
      tokenAuthMethods: ['client_secret_post'],
      scopes: prmScopes,
      resource,
    };
  }
  const authorizationEndpoint = asString(meta.authorization_endpoint);
  const tokenEndpoint = asString(meta.token_endpoint);
  if (!authorizationEndpoint || !tokenEndpoint) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'OAuth discovery अधूरी है (endpoints नहीं मिले)');
  }
  return {
    authorizationEndpoint,
    tokenEndpoint,
    registrationEndpoint: asString(meta.registration_endpoint),
    tokenAuthMethods: asStringArray(meta.token_endpoint_auth_methods_supported),
    scopes: prmScopes.length ? prmScopes : asStringArray(meta.scopes_supported),
    resource,
  };
}

export async function registerOAuthClient(
  discovery: McpOAuthDiscovery,
  redirectUri: string
): Promise<{ clientId: string; clientSecret?: string }> {
  if (!discovery.registrationEndpoint) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'OAuth dynamic registration supported नहीं है — MCP form में static Client ID/Secret दें');
  }
  const authMethod = discovery.tokenAuthMethods.includes('none')
    ? 'none'
    : discovery.tokenAuthMethods.includes('client_secret_post')
      ? 'client_secret_post'
      : discovery.tokenAuthMethods[0];
  const body: Record<string, unknown> = {
    client_name: 'NASVEN Cowork',
    redirect_uris: [redirectUri],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  };
  if (authMethod) body.token_endpoint_auth_method = authMethod;
  if (discovery.scopes.length) body.scope = discovery.scopes.join(' ');
  const r = await fetchJson(discovery.registrationEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const clientId = asString(r.data?.client_id);
  if (r.status < 200 || r.status >= 300 || !clientId) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'OAuth client registration fail हो गया');
  }
  const returned = Array.isArray(r.data?.redirect_uris) ? (r.data.redirect_uris as unknown[]) : undefined;
  if (returned && !returned.includes(redirectUri)) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'OAuth registration ने redirect_uri confirm नहीं किया');
  }
  return { clientId, clientSecret: asString(r.data?.client_secret) };
}

export function buildAuthorizeUrl(
  discovery: McpOAuthDiscovery,
  opts: { clientId: string; redirectUri: string; state: string; challenge: string }
): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    state: opts.state,
    code_challenge: opts.challenge,
    code_challenge_method: 'S256',
  });
  if (discovery.scopes.length) params.set('scope', discovery.scopes.join(' '));
  if (discovery.resource) params.set('resource', discovery.resource);
  return `${discovery.authorizationEndpoint}?${params.toString()}`;
}

function parseTokenResponse(r: { status: number; data: Record<string, unknown> | null }): McpOAuthTokens {
  const accessToken = asString(r.data?.access_token);
  if (r.status < 200 || r.status >= 300 || !accessToken) {
    const detail = asString(r.data?.error_description) ?? asString(r.data?.error) ?? `HTTP ${r.status}`;
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', `OAuth token exchange fail (${detail.slice(0, 160)})`);
  }
  const expiresIn = Number(r.data?.expires_in);
  const ttlMs = Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn * 1000 : 3600_000;
  return {
    accessToken,
    refreshToken: asString(r.data?.refresh_token),
    expiresAt: new Date(Date.now() + ttlMs),
    scope: asString(r.data?.scope),
  };
}

export async function exchangeOAuthCode(
  tokenEndpoint: string,
  opts: { code: string; clientId: string; clientSecret?: string; redirectUri: string; verifier: string; resource?: string }
): Promise<McpOAuthTokens> {
  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    code: opts.code,
    redirect_uri: opts.redirectUri,
    client_id: opts.clientId,
    code_verifier: opts.verifier,
  });
  if (opts.clientSecret) form.set('client_secret', opts.clientSecret);
  if (opts.resource) form.set('resource', opts.resource);
  const r = await fetchJson(tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
  });
  return parseTokenResponse(r);
}

export async function refreshOAuthTokens(
  tokenEndpoint: string,
  opts: { refreshToken: string; clientId: string; clientSecret?: string; resource?: string }
): Promise<McpOAuthTokens> {
  const form = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: opts.refreshToken,
    client_id: opts.clientId,
  });
  if (opts.clientSecret) form.set('client_secret', opts.clientSecret);
  if (opts.resource) form.set('resource', opts.resource);
  const r = await fetchJson(tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
  });
  const tokens = parseTokenResponse(r);
  if (!tokens.refreshToken) tokens.refreshToken = opts.refreshToken;
  return tokens;
}
