/** Bounded MCP Streamable HTTP POST. Remote HTTPS uses the DNS-pinned adapter. */
import { getPinnedHttpAdapter, PinnedHttpError } from '../../core/adapters/pinned-http';
import { resolvePinnedPublicUrl } from './cowork-document-ssrf';
import { safeIntegrationUrl } from './cowork-integration-secrets';
import { CoworkError } from './cowork.types';

const MAX_BODY_BYTES = 1_000_000;
const TIMEOUT_MS = 15000;

export interface McpHttpResult {
  status: number;
  body: string;
  contentType: string;
  sessionId?: string;
}

export async function postMcpHttp(
  rawUrl: string, headers: Record<string, string>, body: string
): Promise<McpHttpResult> {
  const url = new URL(safeIntegrationUrl(rawUrl));
  const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol === 'https:' && !loopback) {
    const safe = await resolvePinnedPublicUrl(url.toString());
    try {
      return await getPinnedHttpAdapter().fetch(safe.url, safe.pinned, {
        method: 'POST', headers, body, maxBytes: MAX_BODY_BYTES, timeoutMs: TIMEOUT_MS,
      });
    } catch (error) {
      if (error instanceof CoworkError) throw error;
      if (error instanceof PinnedHttpError && error.reason === 'TOO_LARGE') {
        throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP उत्तर बहुत बड़ा है');
      }
      throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
    }
  }

  // safeIntegrationUrl permits plain HTTP only on literal loopback hosts;
  // retain locally hosted HTTPS MCP servers as well.
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST', redirect: 'error', headers, body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'MCP उत्तर बहुत बड़ा है');
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof CoworkError) throw error;
    throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');
  } finally {
    if (reader) await reader.cancel().catch(() => undefined);
  }
  return {
    status: response.status,
    body: Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), total).toString('utf8'),
    contentType: response.headers.get('content-type') ?? '',
    sessionId: response.headers.get('mcp-session-id') ?? undefined,
  };
}
