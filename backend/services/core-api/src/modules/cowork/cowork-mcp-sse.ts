/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Legacy MCP HTTP+SSE transport: open the GET event stream, read the
 * endpoint event, POST the JSON-RPC message there, then await the
 * matching response on the stream. Same-origin endpoint validation
 * blocks a malicious server from redirecting POSTs off-origin (SSRF).
 */

import { CoworkError } from './cowork.types';
import { openSse, postSse } from './cowork-mcp-sse-http';

const MAX_BODY_BYTES = 1_000_000;

export async function sseRpc(
  url: string,
  headers: Record<string, string>,
  payload: Record<string, unknown>,
  _sessionId?: string
): Promise<unknown> {
  const connection = await openSse(url, headers);
  if (connection.stream.status < 200 || connection.stream.status >= 300) {
    connection.stream.close();
    throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', `MCP सर्वर त्रुटि (HTTP ${connection.stream.status})`);
  }
  const reader = connection.stream.chunks[Symbol.asyncIterator]();
  const decoder = new TextDecoder();
  let buffer = '';
  let total = 0;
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
      let next: IteratorResult<Uint8Array>;
      try { next = await reader.next(); }
      catch { throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया'); }
      const { done, value } = next;
      if (done) throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP SSE stream बंद हो गया');
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP उत्तर बहुत बड़ा है');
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
    const postStatus = await postSse(endpoint, headers, payload, connection);
    if (postStatus < 200 || postStatus >= 300) {
      throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', `MCP सर्वर त्रुटि (HTTP ${postStatus})`);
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
    connection.stream.close();
  }
}
