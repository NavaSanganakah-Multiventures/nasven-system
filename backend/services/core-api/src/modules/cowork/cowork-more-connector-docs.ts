/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Document fetchers for Cowork's additional OAuth connectors.
 */
import { CoworkError } from './cowork.types';
import { getMoreAccessToken } from './cowork-more-connectors';
import { ImportedDocument } from './cowork-document-import';

const MAX_DOC_CHARS = 100_000;
const MAX_DOCS = 25;

function capBody(text: string): string {
  // One empty item (message/file/page with no text) must not fail the whole
  // batch: callers check the final docs list. NULs and blank bodies -> ''.
  const cleaned = text.replace(/\u0000/g, '').trim();
  return cleaned.length > MAX_DOC_CHARS ? cleaned.slice(0, MAX_DOC_CHARS) : cleaned;
}

/** Pushes a document only when the capped body has real text. */
function pushDoc(docs: ImportedDocument[], title: string, body: string, sourceRef: string): void {
  const capped = capBody(body);
  if (!capped) return;
  docs.push({ title: title.slice(0, 300), body: capped, sourceRef: sourceRef.slice(0, 500) });
}

const MAX_BYTES = 1_000_000;

async function readText(res: Response): Promise<string> {
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new CoworkError(400, 'INVALID_INPUT', 'Response bahut bada hai (max 1MB)');
  return buf.toString('utf8');
}

async function readJson(res: Response): Promise<any> {
  const text = await readText(res);
  try {
    return JSON.parse(text);
  } catch {
    throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'Invalid JSON response');
  }
}

function decodeBase64Url(value: string): string {
  return Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

export async function fetchGmailDocuments(userId: string, query = '', max = 20): Promise<ImportedDocument[]> {
  const token = await getMoreAccessToken(userId, 'gmail');
  const safeMax = Math.min(Math.max(Number.isFinite(Number(max)) ? Number(max) : 20, 1), MAX_DOCS);
  const listRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${safeMax}${query ? `&q=${encodeURIComponent(query)}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!listRes.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `Gmail list failed (HTTP ${listRes.status})`);
  const list = (await readJson(listRes)) as { messages?: Array<{ id: string; threadId: string }> };
  const docs: ImportedDocument[] = [];
  for (const msg of (list.messages ?? []).slice(0, MAX_DOCS)) {
    const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msg.id)}?format=full`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) continue;
    const data = (await readJson(res)) as any;
    const headers = data.payload?.headers ?? [];
    const getHeader = (name: string) => headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? '';
    const subject = getHeader('Subject') || `Gmail message ${msg.id}`;
    const from = getHeader('From');
    const date = getHeader('Date');
    let body = '';
    const collect = (node: any): void => {
      if (!node) return;
      if (node.body?.data && (node.mimeType === 'text/plain' || node.mimeType === 'text/html')) {
        const decoded = decodeBase64Url(node.body.data);
        if (node.mimeType === 'text/plain' && !body) body = decoded;
        if (node.mimeType === 'text/html' && !body) body = decoded.replace(/<[^>]+>/g, ' ');
      }
      for (const child of node.parts ?? []) collect(child);
    };
    collect(data.payload);
    if (!body && data.snippet) body = data.snippet;
    pushDoc(docs, subject, `${from ? `From: ${from}\n` : ''}${date ? `Date: ${date}\n\n` : ''}${body}`, `gmail:${msg.id}`);
  }
  if (!docs.length) throw new CoworkError(400, 'INVALID_INPUT', 'Gmail mein koi document nahi mila');
  return docs;
}

export async function fetchGoogleDriveDocuments(userId: string, query = '', max = 20): Promise<ImportedDocument[]> {
  const token = await getMoreAccessToken(userId, 'google_drive');
  const safeMax = Math.min(Math.max(Number.isFinite(Number(max)) ? Number(max) : 20, 1), MAX_DOCS);
  const escapedQuery = query.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = query ? ` and name contains '${escapedQuery}'` : '';
  const driveParams = new URLSearchParams({
    pageSize: String(safeMax),
    fields: 'files(id,name,mimeType,modifiedTime)',
    q: `trashed=false${q}`,
  });
  const listRes = await fetch(`https://www.googleapis.com/drive/v3/files?${driveParams.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!listRes.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `Drive list failed (HTTP ${listRes.status})`);
  const list = (await listRes.json()) as { files?: Array<{ id: string; name: string; mimeType: string }> };
  const docs: ImportedDocument[] = [];
  for (const file of (list.files ?? []).slice(0, MAX_DOCS)) {
    let url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
    if (file.mimeType === 'application/vnd.google-apps.document') url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`;
    else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) continue;
    const text = await readText(res);
    pushDoc(docs, file.name, text, `google_drive:${file.id}`);
  }
  if (!docs.length) throw new CoworkError(400, 'INVALID_INPUT', 'Drive mein koi document nahi mila');
  return docs;
}

export async function fetchSlackDocuments(userId: string, channelId = '', max = 20): Promise<ImportedDocument[]> {
  const token = await getMoreAccessToken(userId, 'slack');
  const channelsRes = await fetch('https://slack.com/api/conversations.list?types=public_channel,private_channel&limit=100', {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  });
  const channelsData = (await readJson(channelsRes)) as any;
  if (!channelsRes.ok || !channelsData.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', channelsData.error || 'Slack channels list failed');
  const channels = (channelsData.channels ?? []).filter((c: any) => !channelId || c.id === channelId).slice(0, 5);
  const docs: ImportedDocument[] = [];
  for (const channel of channels) {
    const histRes = await fetch(`https://slack.com/api/conversations.history?channel=${encodeURIComponent(channel.id)}&limit=${Math.min(max, 50)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20000),
    });
    const hist = (await readJson(histRes)) as any;
    if (!hist.ok) continue;
    const text = (hist.messages ?? []).map((m: any) => `${m.user ?? 'unknown'}: ${m.text ?? ''}`).join('\n');
    pushDoc(docs, `Slack #${channel.name}`, text, `slack:${channel.id}`);
    if (docs.length >= MAX_DOCS) break;
  }
  if (!docs.length) throw new CoworkError(400, 'INVALID_INPUT', 'Slack mein koi message nahi mila');
  return docs;
}

export async function fetchGitHubDocuments(userId: string, query = '', max = 20): Promise<ImportedDocument[]> {
  const token = await getMoreAccessToken(userId, 'github');
  const safeMax = Math.min(Math.max(Number.isFinite(Number(max)) ? Number(max) : 20, 1), MAX_DOCS);
  const reposRes = await fetch(`https://api.github.com/user/repos?per_page=${safeMax}&sort=updated`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    signal: AbortSignal.timeout(20000),
  });
  if (!reposRes.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `GitHub repos failed (HTTP ${reposRes.status})`);
  const repos = (await readJson(reposRes)) as any[];
  const filtered = (repos ?? [])
    .filter((repo) => !query || String(repo.name ?? '').toLowerCase().includes(query.toLowerCase()))
    .slice(0, safeMax);
  const docs: ImportedDocument[] = [];
  for (const repo of filtered) {
    const readmeRes = await fetch(`https://api.github.com/repos/${encodeURIComponent(repo.owner?.login ?? '')}/${encodeURIComponent(repo.name ?? '')}/readme`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      signal: AbortSignal.timeout(20000),
    });
    if (!readmeRes.ok) continue;
    const readme = (await readJson(readmeRes)) as { content?: string; encoding?: string };
    if (!readme.content) continue;
    const text = readme.encoding === 'base64' ? Buffer.from(readme.content, 'base64').toString('utf8') : readme.content;
    pushDoc(docs, `${repo.full_name ?? repo.name} README`, text, `github:${repo.html_url ?? ''}`);
    if (docs.length >= MAX_DOCS) break;
  }
  if (!docs.length) throw new CoworkError(400, 'INVALID_INPUT', 'GitHub mein koi README/document nahi mila');
  return docs;
}

export async function fetchNotionDocuments(userId: string, query = '', max = 20): Promise<ImportedDocument[]> {
  const token = await getMoreAccessToken(userId, 'notion');
  const safeMax = Math.min(Math.max(Number.isFinite(Number(max)) ? Number(max) : 20, 1), MAX_DOCS);
  const searchRes = await fetch('https://api.notion.com/v1/search', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, page_size: safeMax, filter: { value: 'page', property: 'object' } }),
    signal: AbortSignal.timeout(20000),
  });
  if (!searchRes.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `Notion search failed (HTTP ${searchRes.status})`);
  const search = (await readJson(searchRes)) as { results?: any[] };
  const docs: ImportedDocument[] = [];
  for (const page of (search.results ?? []).slice(0, MAX_DOCS)) {
    const title = page.properties?.title?.title?.[0]?.plain_text || page.properties?.Name?.title?.[0]?.plain_text || 'Notion page';
    const blocksRes = await fetch(`https://api.notion.com/v1/blocks/${encodeURIComponent(page.id)}/children?page_size=100`, {
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2022-06-28' },
      signal: AbortSignal.timeout(20000),
    });
    const blocks = blocksRes.ok ? ((await readJson(blocksRes)) as any) : { results: [] };
    const text = (blocks.results ?? []).map((b: any) => {
      const rich = b[b.type]?.rich_text;
      return Array.isArray(rich) ? rich.map((r: any) => r.plain_text).join('') : '';
    }).filter(Boolean).join('\n');
    pushDoc(docs, String(title), text || '(empty page)', `notion:${page.id}`);
  }
  if (!docs.length) throw new CoworkError(400, 'INVALID_INPUT', 'Notion mein koi page nahi mila');
  return docs;
}

export { fetchZohoMailDocuments, fetchZohoProjectsDocuments } from './cowork-zoho-docs';
