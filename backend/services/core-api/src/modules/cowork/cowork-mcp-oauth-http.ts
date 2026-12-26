/** Bounded DNS-pinned transport for MCP OAuth metadata, registration and tokens. */
import { CoworkError } from './cowork.types';
import { resolvePinnedPublicUrl } from './cowork-document-ssrf';
import { getPinnedHttpAdapter, PinnedHttpError } from '../../core/adapters/pinned-http';

const TIMEOUT_MS = 15000;
const MAX_BODY_BYTES = 1_000_000;

export async function fetchJson(
  url: string,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string }
): Promise<{ status: number; data: Record<string, unknown> | null }> {
  // Discovered OAuth URLs come from the MCP server's own metadata: validate
  // them like user URLs (HTTPS, no private/metadata hosts, DNS answers) so a
  // malicious server cannot point our fetch at internal addresses (SSRF).
  const safe = await resolvePinnedPublicUrl(url);
  let res: { status: number; body: string };
  try {
    res = await getPinnedHttpAdapter().fetch(safe.url, safe.pinned, {
      ...init, maxBytes: MAX_BODY_BYTES, timeoutMs: TIMEOUT_MS,
    });
  } catch (error) {
    if (error instanceof PinnedHttpError && error.reason === 'TOO_LARGE') {
      throw new CoworkError(502, 'INTEGRATION_UPSTREAM_ERROR', 'OAuth उत्तर बहुत बड़ा है');
    }
    throw new CoworkError(502, 'INTEGRATION_UNREACHABLE', 'OAuth server se sampark nahi ho paya');
  }
  const text = res.body;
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
