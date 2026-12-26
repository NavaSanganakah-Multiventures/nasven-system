/** Transport boundary for the legacy MCP SSE handshake. */
import { getPinnedHttpAdapter } from '../../core/adapters/pinned-http';
import type { PinnedAddress, PinnedStream } from '../../core/adapters/pinned-http';
import { resolvePinnedPublicUrl } from './cowork-document-ssrf';
import { safeIntegrationUrl } from './cowork-integration-secrets';
import { CoworkError } from './cowork.types';

const TIMEOUT_MS = 20000;
const MAX_BODY_BYTES = 1_000_000;
const unreachable = () => new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'MCP सर्वर से संपर्क नहीं हो पाया');

export interface SseConnection { stream: PinnedStream; pinned: PinnedAddress | null; remote: boolean }

export async function openSse(raw: string, headers: Record<string, string>): Promise<SseConnection> {
  const url = new URL(safeIntegrationUrl(raw));
  const remote = url.hostname !== 'localhost' && url.hostname !== '127.0.0.1' && url.hostname !== '[::1]';
  if (remote) {
    const { pinned } = await resolvePinnedPublicUrl(url.toString());
    try {
      const open = getPinnedHttpAdapter().openStream;
      if (!open) throw new Error('stream transport unavailable');
      return { stream: await open.call(getPinnedHttpAdapter(), url, pinned, { ...headers, Accept: 'text/event-stream' }, TIMEOUT_MS), pinned, remote };
    } catch { throw unreachable(); }
  }
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'error', headers: { ...headers, Accept: 'text/event-stream' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.body) throw unreachable();
    const reader = res.body.getReader();
    const chunks: AsyncIterable<Uint8Array> = { [Symbol.asyncIterator]: () => ({ next: () => reader.read() }) };
    return { stream: { status: res.status, chunks, close: () => { void reader.cancel().catch(() => undefined); } }, pinned: null, remote };
  } catch { throw unreachable(); }
}

export async function postSse(endpoint: URL, headers: Record<string, string>, payload: Record<string, unknown>, connection: SseConnection): Promise<number> {
  try {
    if (connection.remote) {
      const res = await getPinnedHttpAdapter().fetch(endpoint, connection.pinned, {
        method: 'POST', headers, body: JSON.stringify(payload), maxBytes: MAX_BODY_BYTES, timeoutMs: TIMEOUT_MS,
      });
      return res.status;
    }
    const res = await fetch(endpoint, { method: 'POST', redirect: 'error', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(TIMEOUT_MS) });
    return res.status;
  } catch { throw unreachable(); }
}
