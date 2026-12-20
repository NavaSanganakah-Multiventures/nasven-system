/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Minimal MCP (Model Context Protocol) client over Streamable HTTP.
 * Core-api only: dials user-configured MCP servers, lists tools and calls a
 * tool to fetch documents. Never logs secrets or raw upstream bodies.
 */

import { CoworkError, CoworkMcpServerRow } from './cowork.types';
import { integrationSecret, safeIntegrationUrl } from './cowork-integration-secrets';
import { refreshOAuthTokens } from './cowork-mcp-oauth';
import { saveMcpOAuthTokens } from './cowork-mcp-oauth-store';
import { sseRpc } from './cowork-mcp-sse';

const PROTOCOL_VERSION = '2025-03-26';
const TIMEOUT_MS = 15000;
const MAX_BODY_BYTES = 1_000_000;

interface RpcError {
  code?: number;
  message?: string;
}

interface RpcResponse {
  jsonrpc?: string;
  id?: number | string | null;
  result?: Record<string, unknown>;
  error?: RpcError;
}

export interface McpToolInfo {
  name: string;
  description?: string;
}

async function refreshServerOAuthToken(server: CoworkMcpServerRow): Promise<string | null> {
  const refresh = integrationSecret(server.oauth_refresh_token_encrypted);
  if (!refresh || !server.oauth_token_endpoint || !server.oauth_client_id) return null;
  const tokens = await refreshOAuthTokens(server.oauth_token_endpoint, {
    refreshToken: refresh,
    clientId: server.oauth_client_id,
    clientSecret: integrationSecret(server.oauth_client_secret_encrypted),
  });
  await saveMcpOAuthTokens(server.id, tokens);
  return tokens.accessToken;
}

async function resolveAuthHeaders(server: CoworkMcpServerRow): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  const access = integrationSecret(server.oauth_access_token_encrypted);
  if (access) {
    const expMs = server.oauth_expires_at ? new Date(server.oauth_expires_at).getTime() : 0;
    if (expMs > Date.now() + 60000) {
      headers.Authorization = `Bearer ${access}`;
      return headers;
    }
    const refreshed = await refreshServerOAuthToken(server).catch(() => null);
    if (refreshed) {
      headers.Authorization = `Bearer ${refreshed}`;
      return headers;
    }
    // Refresh failed: the expired token would only produce a confusing 401
    // from the MCP server. Treat it as no OAuth credential (the static
    // header below may still be configured).
    const secret = integrationSecret(server.auth_value_encrypted);
    if (secret && server.auth_header_name) headers[server.auth_header_name] = secret;
    else if (secret) headers.Authorization = `Bearer ${secret}`;
    return headers;
  }
  const secret = integrationSecret(server.auth_value_encrypted);
  if (secret && server.auth_header_name) {
    headers[server.auth_header_name] = secret;
  } else if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }
  return headers;
}

/** Parses a JSON or single/multi-event SSE response body. */
function parseRpcBody(text: string, contentType: string): RpcResponse | null {
  if (contentType.includes('text/event-stream')) {
    for (const line of text.split(/\r?\n/)) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as RpcResponse;
        if (parsed && (parsed.result !== undefined || parsed.error !== undefined)) return parsed;
      } catch {
        /* skip malformed event */
      }
    }
    return null;
  }
  try {
    return JSON.parse(text) as RpcResponse;
  } catch {
    return null;
  }
}

async function rpc(
  server: CoworkMcpServerRow,
  method: string,
  params: Record<string, unknown>,
  id: number,
  sessionId?: string
): Promise<{ response: RpcResponse | null; sessionId?: string }> {
  const headers = await resolveAuthHeaders(server);
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  const safeUrl = safeIntegrationUrl(server.url);
  const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params });
  if (server.transport === 'sse') {
    let parsed: unknown;
    try {
      parsed = await sseRpc(safeUrl, headers, JSON.parse(payload) as Record<string, unknown>, sessionId);
    } catch (e) {
      if (e instanceof CoworkError) throw e;
      throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP उत्तर समय पर नहीं आया');
    }
    const sseResponse = parsed as RpcResponse | null;
    if (sseResponse?.error) {
      throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', sseResponse.error.message?.slice(0, 200) || 'MCP टूल त्रुटि');
    }
    return { response: sseResponse, sessionId };
  }
  const doFetch = (hdrs: Record<string, string>) =>
    fetch(safeUrl, {
      method: 'POST',
      redirect: 'error',
      headers: hdrs,
      body: payload,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  let res: Response;
  try {
    res = await doFetch(headers);
  } catch {
    throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
  }
  if (res.status === 401 && method !== 'notifications/initialized') {
    const refreshed = await refreshServerOAuthToken(server).catch(() => null);
    if (refreshed) {
      const retryHeaders: Record<string, string> = { ...headers, Authorization: `Bearer ${refreshed}` };
      if (sessionId) retryHeaders['Mcp-Session-Id'] = sessionId;
      try {
        res = await doFetch(retryHeaders);
      } catch {
        throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
      }
    }
  }
  const nextSession = res.headers.get('mcp-session-id') ?? sessionId;
  if (!res.ok) {
    if (method === 'notifications/initialized') return { response: null, sessionId: nextSession };
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', `MCP सर्वर त्रुटि (HTTP ${res.status})`);
  }
  const text = await res.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP उत्तर बहुत बड़ा है');
  }
  const response = parseRpcBody(text, res.headers.get('content-type') ?? '');
  if (response?.error) {
    throw new CoworkError(
      502,
      'INTEGRATION_UPSTREAM_ERROR',
      response.error.message?.slice(0, 200) || 'MCP टूल त्रुटि'
    );
  }
  return { response, sessionId: nextSession };
}

async function openSession(
  server: CoworkMcpServerRow
): Promise<{ tools: McpToolInfo[]; sessionId?: string }> {
  const init = await rpc(
    server,
    'initialize',
    {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'nasven-cowork', version: '1.0.0' },
    },
    1
  );
  if (!init.response?.result) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP सर्वर ने पहचान स्वीकार नहीं की');
  }
  await rpc(server, 'notifications/initialized', {}, 2, init.sessionId).catch(() => undefined);
  const listed = await rpc(server, 'tools/list', {}, 3, init.sessionId);
  const rawTools = Array.isArray(listed.response?.result?.tools)
    ? (listed.response?.result?.tools as Array<Record<string, unknown>>)
    : [];
  const tools = rawTools
    .filter((t) => typeof t.name === 'string' && t.name)
    .map((t) => ({
      name: String(t.name).slice(0, 120),
      description: typeof t.description === 'string' ? t.description.slice(0, 300) : undefined,
    }));
  return { tools, sessionId: init.sessionId };
}

export async function listMcpTools(server: CoworkMcpServerRow): Promise<McpToolInfo[]> {
  return (await openSession(server)).tools;
}

export interface McpToolContent {
  type?: string;
  text?: string;
}

/** Calls one MCP tool and returns flattened text blocks. */
export async function callMcpTool(
  server: CoworkMcpServerRow,
  toolName: string,
  args: Record<string, unknown>
): Promise<string> {
  const { sessionId } = await openSession(server);
  const called = await rpc(server, 'tools/call', { name: toolName, arguments: args }, 4, sessionId);
  const content = Array.isArray(called.response?.result?.content)
    ? (called.response?.result?.content as McpToolContent[])
    : [];
  const texts = content
    .filter((c) => c && typeof c.text === 'string' && c.text.trim())
    .map((c) => c.text as string);
  if (!texts.length) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP टूल से कोई दस्तावेज़ नहीं मिला');
  }
  return texts.join('\n\n');
}
