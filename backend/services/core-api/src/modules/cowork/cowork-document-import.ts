/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork document import — pulls documents from user URLs, custom HTTP APIs
 * or MCP tools and turns them into knowledge-base document payloads.
 * SSRF guards: HTTPS only, private/link-local hosts blocked, no redirects,
 * 15s timeout, 1MB response cap.
 */

import { CoworkError } from './cowork.types';
import { getCustomApi, getMcpServer } from './cowork-integrations.service';
import { integrationSecret, safeIntegrationUrl } from './cowork-integration-secrets';
import { callMcpTool } from './cowork-mcp';

const MAX_BYTES = 1_000_000;
const MAX_DOC_CHARS = 100_000;
const FETCH_TIMEOUT_MS = 15000;

export interface ImportedDocument {
  title: string;
  body: string;
  sourceRef: string;
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host.includes(':')) {
    const mapped = host.startsWith('::ffff:') ? host.slice(7) : host;
    if (mapped !== host) return isPrivateHost(mapped);
    return host === '::1' || host === '::' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80');
  }
  const parts = host.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export function assertPublicHttpsUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ URL अमान्य है');
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ URL केवल HTTPS होना चाहिए');
  }
  if (isPrivateHost(url.hostname)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'निजी/लोकल नेटवर्क URL स्वीकार्य नहीं');
  }
  return url;
}

function capBody(text: string): string {
  const cleaned = text.replace(/\u0000/g, '').trim();
  if (!cleaned) throw new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ खाली है');
  return cleaned.length > MAX_DOC_CHARS ? cleaned.slice(0, MAX_DOC_CHARS) : cleaned;
}

async function readCapped(res: Response): Promise<string> {
  const contentLength = Number(res.headers.get('content-length') ?? 0);
  if (contentLength > MAX_BYTES) {
    throw new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ बहुत बड़ा है (अधिकतम 1MB)');
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) {
    throw new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ बहुत बड़ा है (अधिकतम 1MB)');
  }
  return buf.toString('utf8');
}

export async function fetchDocumentFromUrl(url: string): Promise<ImportedDocument> {
  const safe = assertPublicHttpsUrl(url);
  let res: Response;
  try {
    res = await fetch(safe, {
      redirect: 'error',
      headers: { Accept: 'text/plain, text/markdown, application/json;q=0.9, text/html;q=0.5' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw new CoworkError(502, 'IMPORT_UNREACHABLE', 'URL से संपर्क नहीं हो पाया');
  }
  if (!res.ok) {
    throw new CoworkError(502, 'IMPORT_UPSTREAM_ERROR', `URL से दस्तावेज़ नहीं मिला (HTTP ${res.status})`);
  }
  const type = (res.headers.get('content-type') ?? '').toLowerCase();
  if (!/^(text\/|application\/json|application\/xml)/.test(type)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'केवल पाठ/JSON दस्तावेज़ समर्थित हैं');
  }
  const text = await readCapped(res);
  return {
    title: (() => { try { return decodeURIComponent(safe.pathname.split('/').filter(Boolean).pop() || safe.hostname); } catch { return safe.hostname; } })().slice(0, 300),
    body: capBody(text),
    sourceRef: safe.toString().slice(0, 500),
  };
}

function pick<T>(obj: Record<string, unknown>, keys: string[]): T | undefined {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim()) return value as T;
  }
  return undefined;
}

/** Resolves a simple dot-path (e.g. "data.documents") inside parsed JSON. */
export function resolvePath(data: unknown, path: string): unknown {
  let cursor: unknown = data;
  for (const key of path.split('.').map((p) => p.trim()).filter(Boolean)) {
    if (Array.isArray(cursor)) cursor = cursor[0];
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[key];
  }
  return cursor;
}

export function documentsFromJson(
  data: unknown,
  path: string,
  sourceRef: string
): ImportedDocument[] {
  const node = resolvePath(data, path) ?? data;
  const list = Array.isArray(node) ? node : node && typeof node === 'object' ? [node] : [];
  const docs: ImportedDocument[] = [];
  for (const item of list.slice(0, 50)) {
    if (typeof item === 'string') {
      docs.push({ title: path || 'दस्तावेज़', body: capBody(item), sourceRef });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const body = pick<string>(record, ['body', 'content', 'text', 'markdown', 'description']);
    const title = pick<string>(record, ['title', 'name', 'subject', 'id']) || path || 'दस्तावेज़';
    if (!body) continue;
    docs.push({ title: title.slice(0, 300), body: capBody(body), sourceRef });
  }
  if (!docs.length) {
    throw new CoworkError(400, 'INVALID_INPUT', 'उत्तर में कोई दस्तावेज़ (title + body/content) नहीं मिला');
  }
  return docs;
}

export async function importFromCustomApi(
  userId: string,
  apiId: string
): Promise<ImportedDocument[]> {
  const api = await getCustomApi(userId, apiId);
  const url = new URL(safeIntegrationUrl(api.base_url));
  const secret = integrationSecret(api.auth_value_encrypted);
  const headers: Record<string, string> = { Accept: 'application/json, text/plain' };
  if (secret) {
    if (api.auth_type === 'bearer') headers.Authorization = `Bearer ${secret}`;
    else if (api.auth_type === 'header' && api.auth_key_name) headers[api.auth_key_name] = secret;
    else if (api.auth_type === 'query' && api.auth_key_name) url.searchParams.set(api.auth_key_name, secret);
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method: api.http_method,
      redirect: 'error',
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw new CoworkError(502, 'IMPORT_UNREACHABLE', 'कस्टम API से संपर्क नहीं हो पाया');
  }
  if (!res.ok) {
    throw new CoworkError(502, 'IMPORT_UPSTREAM_ERROR', `कस्टम API त्रुटि (HTTP ${res.status})`);
  }
  const text = await readCapped(res);
  const type = (res.headers.get('content-type') ?? '').toLowerCase();
  const ref = `${api.name} · ${api.base_url}`.slice(0, 500);
  if (type.includes('application/json')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new CoworkError(502, 'IMPORT_UPSTREAM_ERROR', 'कस्टम API का JSON अमान्य है');
    }
    return documentsFromJson(parsed, api.documents_path || 'documents', ref);
  }
  return [{ title: api.name.slice(0, 300), body: capBody(text), sourceRef: ref }];
}

export async function importFromMcpTool(
  userId: string,
  serverId: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<ImportedDocument[]> {
  const server = await getMcpServer(userId, serverId);
  const text = await callMcpTool(server, toolName, args || {});
  const ref = `${server.name} · ${toolName}`.slice(0, 500);
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      return documentsFromJson(parsed, 'documents', ref);
    }
  } catch {
    /* plain text tool output */
  }
  return [{ title: toolName.slice(0, 300), body: capBody(text), sourceRef: ref }];
}
