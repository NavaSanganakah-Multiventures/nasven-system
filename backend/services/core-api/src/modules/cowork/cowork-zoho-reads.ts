/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Generic Zoho Books module reads for Cowork (split out of cowork-zoho.ts
 * for the Rule 12 size limit): one-line summaries per module for the
 * @Zoho Books chat mention, and knowledge-base documents (single record
 * or latest-records snapshot) for any module. Token/GET helpers and the
 * typed invoice formatter live in cowork-zoho.ts.
 */

import { CoworkError } from './cowork.types';
import { ZOHO_BOOKS_MODULES } from './cowork-zoho-modules';
import type { ZohoBooksModule, ZohoBooksModuleConfig } from './cowork-zoho-modules';
import { getZohoConnection } from './cowork-connectors';
import {
  assertZohoOrgId,
  getZohoInvoiceDocument,
  listZohoInvoices,
  pickArray,
  pickRecord,
  zohoBooksGetJson,
} from './cowork-zoho';
import { resolveZohoOrgId } from './cowork-zoho-org';
import type { ZohoInvoiceDocument } from './cowork-zoho';

function scalarText(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

export function zohoRowLine(row: Record<string, unknown>, cfg: ZohoBooksModuleConfig): string {
  let title = '';
  for (const key of cfg.titleKeys) {
    title = scalarText(row[key]);
    if (title) break;
  }
  if (!title) title = scalarText(row.id) || '—';
  const parts = [title];
  for (const [field, label] of cfg.metaKeys) {
    const value = scalarText(row[field]);
    if (value) parts.push(`${label}: ${value}`);
  }
  return `- ${parts.join(' · ')}`;
}

export function detectZohoOrgIdFromText(text: string): string | undefined {
  const matches = text.match(/(?<!\d)\d{6,32}(?!\d)/g) ?? [];
  const distinct = [...new Set(matches)];
  return distinct.length === 1 ? distinct[0] : undefined;
}

const ZOHO_BOOKS_QUESTION_RE =
  /\b(?:invoices?|estimates?|expenses?|bills?|contacts?|items?|payments?|sales|purchase|orders?|bank|balance|outstanding|gst)\b|zoho\s*books|(?:^|[\s?.,!;:])(?:इनवॉयस|खर्च|बिल|संपर्क|मदें|भुगतान|आदेश|बैंक|बकाया|शेष|बुक्स)(?:$|[\s?.,!;:])/i;

export function looksLikeZohoBooksQuestion(text: string): boolean {
  return ZOHO_BOOKS_QUESTION_RE.test(text);
}

const ZOHO_ORG_CONTEXT_RE =
  /\b(?:zoho|books|organization|organisation|org|org-id|organization-id|id)\b|संगठन|आईडी/i;

export function hasZohoOrgContext(text: string): boolean {
  return ZOHO_ORG_CONTEXT_RE.test(text);
}

/**
 * One-line summaries for the first `limit` records of a module — used by
 * the @Zoho Books chat mention and knowledge-base snapshots.
 */
export async function fetchZohoBooksModuleLines(
  userId: string,
  organizationId: string,
  module: ZohoBooksModule,
  limit = 5
): Promise<string[]> {
  const orgId = assertZohoOrgId(organizationId);
  const cfg = ZOHO_BOOKS_MODULES[module];
  const perPage = Math.min(Math.max(Math.floor(limit) || 5, 1), 50);
  const data = await zohoBooksGetJson(
    userId,
    `${cfg.path}?organization_id=${encodeURIComponent(orgId)}&per_page=${perPage}&page=1`
  );
  return pickArray(data, cfg.listKeys)
    .slice(0, perPage)
    .map((row) => zohoRowLine(row, cfg));
}

function formatZohoRecordBody(title: string, record: Record<string, unknown>): string {
  const lines = [title];
  for (const [key, value] of Object.entries(record)) {
    const scalar = scalarText(value);
    if (scalar) {
      lines.push(`${key}: ${scalar}`);
      continue;
    }
    if (Array.isArray(value)) {
      lines.push(`${key}: ${value.length} मदें`);
      for (const item of value.slice(0, 10)) {
        if (item && typeof item === 'object') {
          const row = item as Record<string, unknown>;
          const name =
            scalarText(row.name) ||
            scalarText(row.item_name) ||
            scalarText(row.description) ||
            scalarText(row.id) ||
            'मद';
          const qty = scalarText(row.quantity);
          const rate = scalarText(row.rate);
          const total = scalarText(row.item_total) || scalarText(row.total) || scalarText(row.amount);
          const bits = [name];
          if (qty) bits.push(`मात्रा ${qty}`);
          if (rate) bits.push(`दर ${rate}`);
          if (total) bits.push(`कुल ${total}`);
          lines.push(`- ${bits.join(' · ')}`);
        }
      }
    }
  }
  return lines.join('\n');
}

/**
 * Live Zoho Books section for chat context. Falls back to the saved
 * organization_id on the user's connection when none is supplied. Each
 * module fails independently so one missing scope cannot hide the rest.
 */
export async function loadZohoBooksLiveSection(
  userId: string,
  organizationId?: string
): Promise<string> {
  const conn = await getZohoConnection(userId).catch(() => null);
  if (!conn || conn.status !== 'connected' || !conn.access_token_encrypted) {
    return '[Zoho Books: जुड़ा नहीं है — बाह्य संयोजन में ज़ोहो बुक्स Connect करें]';
  }
  const orgId =
    (organizationId || '').trim() ||
    (conn.external_org_id || '').trim() ||
    (await resolveZohoOrgId(userId)) ||
    '';
  if (!orgId) {
    return '[Zoho Books: organization_id चाहिए — Connectors में संगठन आईडी डालकर Save करें, या यहाँ ID लिखकर भेजिए]';
  }
  const parts: string[] = [];
  // Modules fetch concurrently (independent reads); each fails on its own
  // so one missing scope cannot hide the rest or stall the whole section.
  const extraModules: ZohoBooksModule[] = ['contacts', 'items', 'estimates', 'expenses', 'taxes'];
  const [invoices, ...moduleLines] = await Promise.all([
    listZohoInvoices(userId, orgId, 1).catch(() => null),
    ...extraModules.map((mod) => fetchZohoBooksModuleLines(userId, orgId, mod, 3).catch(() => [] as string[])),
  ]);
  if (invoices?.length) {
    const lines = invoices
      .slice(0, 3)
      .map(
        (inv) =>
          `- ${inv.number || inv.id} — ${inv.customer} · कुल: ${inv.total} · शेष: ${inv.balance} · स्थिति: ${inv.status} · दिनांक: ${inv.date}`
      );
    parts.push(`इनवॉयस:\n${lines.join('\n')}`);
  }
  moduleLines.forEach((lines, i) => {
    if (lines.length) parts.push(`${ZOHO_BOOKS_MODULES[extraModules[i]].label}:\n${lines.join('\n')}`);
  });
  if (!parts.length) {
    return '[Zoho Books: कोई module डेटा नहीं मिला — संगठन आईडी जांचें; पुराने कनेक्शन पर Disconnect करके फिर Connect करें (नए scopes के लिए)]';
  }
  return `[Zoho Books (live)]\nनीचे realtime Zoho Books डेटा है — उत्तर इसी पर आधारित दो; जो जानकारी नीचे न हो, उसे अनुमान से मत बताओ।\n\n${parts.join('\n\n')}`.slice(0, 12000);
}

/**
 * Knowledge-base document for any Books module: a single record when
 * `recordId` is given (invoices keep their detailed formatter), otherwise
 * a snapshot list of the latest records.
 */
export async function getZohoBooksModuleDocument(
  userId: string,
  organizationId: string,
  module: ZohoBooksModule,
  recordId?: string
): Promise<ZohoInvoiceDocument> {
  const orgId = assertZohoOrgId(organizationId);
  const cfg = ZOHO_BOOKS_MODULES[module];
  const recId = (recordId || '').trim();
  if (module === 'invoices' && recId) {
    return getZohoInvoiceDocument(userId, orgId, recId);
  }
  if (recId) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(recId)) {
      throw new CoworkError(400, 'INVALID_INPUT', 'रिकॉर्ड आईडी अमान्य है');
    }
    const data = await zohoBooksGetJson(
      userId,
      `${cfg.path}/${encodeURIComponent(recId)}?organization_id=${encodeURIComponent(orgId)}`
    );
    const record = pickRecord(data, cfg.detailKeys);
    if (!record) {
      throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'ज़ोहो बुक्स से रिकॉर्ड विवरण खाली है');
    }
    const titleText = zohoRowLine(record, cfg).replace(/^- /, '');
    return {
      title: `ज़ोहो ${cfg.label} — ${titleText}`.slice(0, 300),
      body: formatZohoRecordBody(`${cfg.label}: ${titleText}`, record).slice(0, 100000),
      sourceRef: `zoho_books:${orgId}:${module}:${recId}`.slice(0, 500),
    };
  }
  const lines = await fetchZohoBooksModuleLines(userId, orgId, module, 25);
  return {
    title: `ज़ोहो ${cfg.label} (सूची)`,
    body: [`${cfg.label} — नवीनतम ${lines.length} रिकॉर्ड:`, ...lines].join('\n').slice(0, 100000),
    sourceRef: `zoho_books:${orgId}:${module}:list`.slice(0, 500),
  };
}
