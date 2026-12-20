/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Legacy MCP HTTP+SSE transport: open the GET event stream, read the
 * endpoint event, POST the JSON-RPC message there, then await the
 * matching response on the stream. Same-origin endpoint validation
 * blocks a malicious server from redirecting POSTs off-origin (SSRF).
 */

import { CoworkError } from './cowork.types';

const TIMEOUT_MS = 20000;
const MAX_BODY_BYTES = 1_000_000;

export async function sseRpc(
  url: string,
  headers: Record<string, string>,
  payload: Record<string, unknown>,
  _sessionId?: string
): Promise<unknown> {
  let streamRes: Response;
  try {
    streamRes = await fetch(url, {
      method: 'GET',
      redirect: 'error',
      headers: { ...headers, Accept: 'text/event-stream' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
  }
  if (!streamRes.ok || !streamRes.body) {
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', `MCP सर्वर त्रुटि (HTTP ${streamRes.status})`);
  }
  const reader = streamRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const readEventData = async (): Promise<string> => {
    for (;;) {
      const sep = buffer.indexOf('\n\n');
      if (sep >= 0) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const dataLines = block
          .split('\n')
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).replace(/^ /, ''));
        if (dataLines.length) return dataLines.join('\n');
        continue;
      }
      const { done, value } = await reader.read();
      if (done) throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP SSE stream बंद हो गया');
      buffer += decoder.decode(value, { stream: true });
      if (Buffer.byteLength(buffer, 'utf8') > MAX_BODY_BYTES) {
        throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP उत्तर बहुत बड़ा है');
      }
    }
  };
  try {
    const first = await readEventData();
    let firstParsed: unknown = null;
    try {
      firstParsed = JSON.parse(first);
    } catch {
      firstParsed = null;
    }
    const expectedId = (payload as { id?: unknown }).id;
    if (firstParsed && typeof firstParsed === 'object' && ('result' in (firstParsed as object) || 'error' in (firstParsed as object))) {
      return firstParsed;
    }
    const endpointRaw = first.trim();
    if (!endpointRaw) throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'SSE endpoint नहीं मिला');
    const endpoint = new URL(endpointRaw, url);
    if (endpoint.origin !== new URL(url).origin) {
      throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'SSE endpoint origin मेल नहीं खाता');
    }
    let postRes: Response;
    try {
      postRes = await fetch(endpoint.toString(), {
        method: 'POST',
        redirect: 'error',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
    }
    if (!postRes.ok && postRes.status !== 202) {
      throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', `MCP सर्वर त्रुटि (HTTP ${postRes.status})`);
    }
    if (typeof payload.method === 'string' && payload.method.startsWith('notifications/')) return null;
    for (;;) {
      const data = await readEventData();
      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch {
        continue;
      }
      if (parsed && typeof parsed === 'object' && (parsed as { id?: unknown }).id === expectedId) return parsed;
    }
  } finally {
    reader.cancel().catch(() => undefined);
  }
}
