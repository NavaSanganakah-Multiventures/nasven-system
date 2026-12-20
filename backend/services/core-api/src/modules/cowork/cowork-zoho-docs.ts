/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Document fetchers for the Zoho Mail and Zoho Projects OAuth connectors
 * (India DC, like Zoho Books). Split from cowork-more-connector-docs.ts
 * to respect the 250-line Rule 12 limit.
 */
import { CoworkError } from './cowork.types';
import { getMoreAccessToken } from './cowork-more-connectors';
import { ImportedDocument } from './cowork-document-import';

const MAX_DOC_CHARS = 100_000;
const MAX_DOCS = 25;
const MAX_BYTES = 1_000_000;

function capBody(text: string): string {
  const cleaned = text.replace(/\u0000/g, '').trim();
  if (!cleaned) throw new CoworkError(400, 'INVALID_INPUT', 'Document empty hai');
  return cleaned.length > MAX_DOC_CHARS ? cleaned.slice(0, MAX_DOC_CHARS) : cleaned;
}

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

function zohoMailStripHtml(text: string): string {
  return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Zoho Mail (India DC): accounts -> search messages -> first message content when folder info is present. */
export async function fetchZohoMailDocuments(userId: string, query = '', max = 20): Promise<ImportedDocument[]> {
  const token = await getMoreAccessToken(userId, 'zoho_mail');
  const safeMax = Math.min(Math.max(Number.isFinite(Number(max)) ? Number(max) : 20, 1), MAX_DOCS);
  const headers = { Authorization: `Zoho-oauthtoken ${token}` };
  const acctRes = await fetch('https://mail.zoho.in/api/accounts', {
    headers,
    signal: AbortSignal.timeout(20000),
  });
  if (!acctRes.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `Zoho Mail accounts failed (HTTP ${acctRes.status})`);
  const acctData = (await readJson(acctRes)) as any;
  const accounts = Array.isArray(acctData) ? acctData : (acctData.data ?? acctData.accounts ?? []);
  const accountId = accounts[0]?.accountId ?? accounts[0]?.account_id ?? accounts[0]?.id;
  if (!accountId) throw new CoworkError(400, 'INVALID_INPUT', 'Zoho Mail account nahi mila');
  const searchKey = query.trim().slice(0, 200) || 'newMails';
  const listUrl = `https://mail.zoho.in/api/accounts/${encodeURIComponent(String(accountId))}/messages/search?searchKey=${encodeURIComponent(searchKey)}&start=1&limit=${safeMax}&includeto=true`;
  const res = await fetch(listUrl, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `Zoho Mail search failed (HTTP ${res.status})`);
  const data = (await readJson(res)) as any;
  const messages: any[] = (Array.isArray(data) ? data : (data.data ?? [])).slice(0, safeMax);
  const docs: ImportedDocument[] = [];
  for (const [idx, msg] of messages.entries()) {
    const subject = String(msg.subject ?? msg.title ?? '(no subject)').slice(0, 300);
    let bodyText = String(msg.summary ?? msg.snippet ?? msg.content ?? '');
    const folderId = msg.folderId ?? msg.folder_id;
    const messageId = msg.messageId ?? msg.id;
    if (idx === 0 && folderId && messageId) {
      try {
        const cRes = await fetch(`https://mail.zoho.in/api/accounts/${encodeURIComponent(String(accountId))}/folders/${encodeURIComponent(String(folderId))}/messages/${encodeURIComponent(String(messageId))}/content`, {
          headers,
          signal: AbortSignal.timeout(20000),
        });
        if (cRes.ok) {
          const cData = (await readJson(cRes)) as any;
          const content = cData?.data?.content ?? cData?.content;
          if (typeof content === 'string' && content.trim()) bodyText = content;
        }
      } catch {
        /* summary fallback stands */
      }
    }
    if (/<[a-z][\s\S]*>/i.test(bodyText)) bodyText = zohoMailStripHtml(bodyText);
    const from = String(msg.fromAddress ?? msg.sender ?? msg.from ?? '');
    const date = String(msg.receivedTime ?? msg.receivedDate ?? msg.date ?? '');
    const prefix = [from ? `From: ${from}` : '', date ? `Date: ${date}` : ''].filter(Boolean).join('\n');
    docs.push({
      title: subject,
      body: capBody([prefix, bodyText].filter(Boolean).join('\n\n') || '(empty email)'),
      sourceRef: `zoho_mail:${String(messageId ?? idx)}`.slice(0, 500),
    });
  }
  if (!docs.length) throw new CoworkError(400, 'INVALID_INPUT', 'Zoho Mail me koi email nahi mila');
  return docs;
}

/** Zoho Projects V3 (India DC): portals -> first portal projects, filtered by query on name. */
export async function fetchZohoProjectsDocuments(userId: string, query = '', max = 20): Promise<ImportedDocument[]> {
  const token = await getMoreAccessToken(userId, 'zoho_projects');
  const safeMax = Math.min(Math.max(Number.isFinite(Number(max)) ? Number(max) : 20, 1), MAX_DOCS);
  const headers = { Authorization: `Bearer ${token}` };
  const portalsRes = await fetch('https://projects.zoho.in/api/v3/portals', {
    headers,
    signal: AbortSignal.timeout(20000),
  });
  if (!portalsRes.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `Zoho Projects portals failed (HTTP ${portalsRes.status})`);
  const pData = (await readJson(portalsRes)) as any;
  const portals: any[] = Array.isArray(pData) ? pData : (pData.portals ?? pData.data ?? []);
  const portalId = portals[0]?.id;
  if (!portalId) throw new CoworkError(400, 'INVALID_INPUT', 'Zoho Projects portal nahi mila');
  const res = await fetch(`https://projects.zoho.in/api/v3/portal/${encodeURIComponent(String(portalId))}/projects?page=1&per_page=${safeMax}`, {
    headers,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `Zoho Projects list failed (HTTP ${res.status})`);
  const data = (await readJson(res)) as any;
  const projects: any[] = (Array.isArray(data) ? data : (data.projects ?? data.data ?? []))
    .filter((pr: any) => !query.trim() || String(pr.name ?? '').toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, safeMax);
  const docs: ImportedDocument[] = projects.map((pr: any) => ({
    title: String(pr.name ?? pr.id ?? 'Project').slice(0, 300),
    body: capBody([
      pr.description ? String(pr.description) : '',
      [pr.key ? `Key: ${pr.key}` : '', pr.status ? `Status: ${pr.status}` : '', pr.project_type ? `Type: ${pr.project_type}` : ''].filter(Boolean).join(' · '),
    ].filter(Boolean).join('\n') || '(no description)'),
    sourceRef: `zoho_projects:${String(pr.id ?? '')}`.slice(0, 500),
  }));
  if (!docs.length) throw new CoworkError(400, 'INVALID_INPUT', 'Zoho Projects me koi project nahi mila');
  return docs;
}
