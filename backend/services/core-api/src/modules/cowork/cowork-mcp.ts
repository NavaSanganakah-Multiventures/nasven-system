/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Minimal MCP (Model Context Protocol) client over Streamable HTTP.
 * Core-api only: dials user-configured MCP servers, lists tools and calls a
 * tool to fetch documents. Never logs secrets or raw upstream bodies.
 */

import { CoworkError, CoworkMcpServerRow } from './cowork.types';
import { integrationSecret, safeIntegrationUrl } from './cowork-integration-secrets';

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

function authHeaders(server: CoworkMcpServerRow): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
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
  const headers = authHeaders(server);
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  const safeUrl = safeIntegrationUrl(server.url);
  let res: Response;
  try {
    res = await fetch(safeUrl, {
      method: 'POST',
      redirect: 'error',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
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
