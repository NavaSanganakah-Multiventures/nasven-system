/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Per-conversation chat context (extracted from cowork-langgraph.ts,
 * Rule 12): owner's skills (skill_agent only) plus knowledge-base
 * documents from every graph, so the agent can read content attached
 * via URLs, MCP tools, custom APIs and OAuth connectors.
 */

import { ChatMention, CoworkConversationRow, CoworkError, CoworkKbWithDocs } from './cowork.types';
import { loadUserSkillsContext } from './cowork-skills.service';
import { listKnowledgeBasesRecent } from './cowork-kb.service';
import { ImportedDocument, importFromMcpTool } from './cowork-document-import';
import {
  fetchGitHubDocuments,
  fetchGmailDocuments,
  fetchGoogleDriveDocuments,
  fetchNotionDocuments,
  fetchSlackDocuments,
  fetchZohoMailDocuments,
  fetchZohoProjectsDocuments,
} from './cowork-more-connector-docs';
import { MORE_CONNECTOR_PROVIDERS } from './cowork-more-connectors';
import { getZohoConnection } from './cowork-connectors';
import { detectZohoOrgIdFromText, hasZohoOrgContext, loadZohoBooksLiveSection, looksLikeZohoBooksQuestion } from './cowork-zoho-reads';
import { withPlainTextMentions } from './cowork-plain-mentions';

/**
 * Knowledge-base context for chat: documents the user attached from any
 * source (manual, URL, custom API, MCP, Zoho, or OAuth connectors such as
 * GitHub/Gmail/Drive/Slack/Notion) are prepended as a system message for
 * EVERY graph, so the agent can actually read connector content instead
 * of answering blind. Capped so a large KB cannot blow the prompt budget;
 * a KB load failure must never break chat (falls back to no context).
 */
const KB_CONTEXT_MAX_CHARS = 24000;
const KB_CONTEXT_MAX_DOCS = 12;
const KB_DOC_MAX_CHARS = 4000;

function finishKnowledgeContext(parts: string[], truncated = false): string {
  if (!parts.length) return '';
  const note = truncated
    ? '\n\n[कुछ दस्तावेज़/भाग सीमा (12 दस्तावेज़ / 24000 अक्षर) के कारण छोड़े गए — पूरा ज्ञान आधार UI में खोलकर देखें।]'
    : '';
  return [
    'उपयोगकर्ता के ज्ञान आधार दस्तावेज़ (GitHub/Zoho/Gmail/Drive/Slack/Notion/MCP/API/URL से जोड़े गए सहित) — प्रश्न इनसे जुड़ा हो तो उत्तर इन्हीं पर आधारित होना चाहिए:',
    '',
    parts.join('\n\n---\n\n') + note,
  ].join('\n');
}

export function formatKnowledgeContext(kbs: CoworkKbWithDocs[]): string {
  const parts: string[] = [];
  let used = 0;
  let truncated = false;
  for (const kb of kbs) {
    if (parts.length >= KB_CONTEXT_MAX_DOCS) break;
    for (const doc of kb.documents ?? []) {
      if (parts.length >= KB_CONTEXT_MAX_DOCS) { truncated = true; break; }
      const rawBody = doc.body ?? '';
      if (rawBody.length > KB_DOC_MAX_CHARS) truncated = true;
      const body = rawBody.slice(0, KB_DOC_MAX_CHARS);
      const chunk = `[ज्ञान आधार: ${kb.name}] ${doc.title} (स्रोत: ${doc.source ?? 'manual'})\n${body}`;
      if (parts.length && used + chunk.length > KB_CONTEXT_MAX_CHARS) return finishKnowledgeContext(parts, true);
      parts.push(chunk);
      used += chunk.length;
    }
  }
  return finishKnowledgeContext(parts, truncated);
}

export async function loadKnowledgeContext(userId: string, kbIds?: string[]): Promise<string> {
  try {
    return formatKnowledgeContext(await listKnowledgeBasesRecent(userId, kbIds));
  } catch {
    return '';
  }
}

const MENTION_TYPES = new Set(['kb', 'connector', 'mcp']);

function mentionString(value: unknown, field: string, max: number, required: boolean): string | undefined {
  if (value === undefined || value === null) {
    if (required) throw new CoworkError(400, 'INVALID_INPUT', `${field} आवश्यक है`);
    return undefined;
  }
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new CoworkError(400, 'INVALID_INPUT', `${field} अमान्य है`);
  }
  return value.trim();
}

/** Validates the per-message mentions sent by the composer (@ picker). */
export function parseChatMentions(value: unknown): ChatMention[] | undefined {
  if (value === undefined || value === null) return undefined;
  const invalid = (msg: string) => new CoworkError(400, 'INVALID_INPUT', msg);
  if (!Array.isArray(value)) throw invalid('mentions सूची होनी चाहिए');
  if (value.length > 5) throw invalid('एक संदेश में अधिकतम 5 mentions');
  return value.map((raw): ChatMention => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid('प्रत्येक mention ऑब्जेक्ट होनी चाहिए');
    const m = raw as Record<string, unknown>;
    if (typeof m.type !== 'string' || !MENTION_TYPES.has(m.type)) throw invalid('mention type अमान्य है (kb/connector/mcp)');
    if (m.type === 'kb') return { type: 'kb', id: mentionString(m.id, 'id', 64, true) };
    if (m.type === 'connector') {
      const provider = mentionString(m.provider, 'provider', 32, true) as string;
      if (provider !== 'zoho_books' && !MORE_CONNECTOR_PROVIDERS.includes(provider as (typeof MORE_CONNECTOR_PROVIDERS)[number])) {
        throw invalid('connector provider अमान्य है');
      }
      return { type: 'connector', provider, organizationId: mentionString(m.organizationId, 'organizationId', 40, false) };
    }
    const id = mentionString(m.id, 'id', 64, true) as string;
    const toolName = mentionString(m.toolName, 'toolName', 120, true) as string;
    let args: Record<string, unknown> = {};
    if (m.args !== undefined && m.args !== null) {
      if (typeof m.args !== 'object' || Array.isArray(m.args)) throw invalid('args ऑब्जेक्ट होना चाहिए');
      if (JSON.stringify(m.args).length > 8000) throw invalid('args बहुत बड़ा है (अधिकतम 8000 अक्षर)');
      args = m.args as Record<string, unknown>;
    }
    return { type: 'mcp', id, toolName, args };
  });
}

const MENTION_DOC_MAX_CHARS = 4000;
const TOTAL_CONTEXT_MAX_CHARS = 24000; // hard cap for the whole assembled system context

export function formatMentionContext(label: string, docs: ImportedDocument[]): string {
  const parts = docs.slice(0, 3).map((d) => `${d.title}\n${(d.body ?? '').slice(0, MENTION_DOC_MAX_CHARS)}`);
  if (!parts.length) return '';
  return [`[${label}]`, parts.join('\n\n---\n\n')].join('\n');
}

function mentionLabel(m: ChatMention): string {
  if (m.type === 'mcp') return `MCP ${m.toolName ?? ''}`;
  if (m.type === 'connector') return (m.provider ?? '').replace(/_/g, ' ');
  return 'ज्ञान आधार';
}

function mentionErrorText(e: unknown): string {
  return e instanceof CoworkError ? e.message.slice(0, 160) : 'संपर्क नहीं हो पाया';
}

async function loadConnectorSection(userId: string, m: ChatMention, query: string): Promise<string> {
  const provider = m.provider ?? '';
  if (provider === 'zoho_books') {
    return loadZohoBooksLiveSection(userId, m.organizationId);
  }
  let docs: ImportedDocument[] = [];
  if (provider === 'gmail') docs = await fetchGmailDocuments(userId, query, 3);
  else if (provider === 'google_drive') docs = await fetchGoogleDriveDocuments(userId, query, 3);
  else if (provider === 'slack') docs = await fetchSlackDocuments(userId, '', 10);
  else if (provider === 'github') docs = await fetchGitHubDocuments(userId, query, 3);
  else if (provider === 'notion') docs = await fetchNotionDocuments(userId, query, 3);
  else if (provider === 'zoho_mail') docs = await fetchZohoMailDocuments(userId, query, 3);
  else if (provider === 'zoho_projects') docs = await fetchZohoProjectsDocuments(userId, query, 3);
  else return '';
  return formatMentionContext(`${mentionLabel(m)} (live)`, docs);
}

async function loadMentionSections(userId: string, query: string, mentions: ChatMention[]): Promise<string[]> {
  // Load independent sources concurrently (order preserved): serial fetches
  // could burn minutes of the stream budget before the model even starts.
  const targets = mentions.filter((m) => m.type !== 'kb'); // kb handled by the KB loader
  const results = await Promise.all(
    targets.map(async (m) => {
      try {
        const text = m.type === 'mcp'
          ? formatMentionContext(mentionLabel(m), await importFromMcpTool(userId, m.id!, m.toolName!, m.args ?? {}))
          : await loadConnectorSection(userId, m, query);
        return text || null;
      } catch (e) {
        return `[${mentionLabel(m)}: उपलब्ध नहीं — ${mentionErrorText(e)}]`;
      }
    })
  );
  return results.filter((t): t is string => !!t);
}

function plainTextOf(content: string | Array<Record<string, unknown>>): string {
  if (typeof content === 'string') return content;
  return content.map((b) => (typeof b?.text === 'string' ? b.text : '')).join(' ');
}

/**
 * Per-conversation context: owner's skills (skill_agent only) + KB
 * documents (every graph; only mentioned KBs when kb mentions present)
 * + live per-message mentions (connectors/MCP). Other users' data never
 * enters; a source failure degrades to a short note, never breaks chat.
 */
export async function withConversationContext(
  conversation: CoworkConversationRow,
  content: string | Array<Record<string, unknown>>,
  mentions?: ChatMention[]
): Promise<Array<{ role: string; content: unknown }>> {
  const userMessages = [{ role: 'user', content }];
  const rawText = plainTextOf(content);
  const effectiveMentions = withPlainTextMentions(mentions, rawText);
  const sections: string[] = [];
  let sectionBudget = TOTAL_CONTEXT_MAX_CHARS;
  const pushSection = (text: string) => {
    if (!text || sectionBudget <= 0) return;
    if (text.length <= sectionBudget) { sections.push(text); sectionBudget -= text.length; return; }
    const marker = '\n[संदर्भ सीमा के कारण आगे का भाग छोड़ा गया]';
    const take = Math.max(0, sectionBudget - marker.length);
    if (take > 0) sections.push(text.slice(0, take) + marker);
    sectionBudget = 0;
  };
  if (conversation.graph_id === 'skill_agent') {
    const skillsCtx = await loadUserSkillsContext(conversation.user_id).catch(() => '');
    if (skillsCtx) pushSection(skillsCtx);
  }
  // Explicit per-message mentions get budget priority over the generic KB
  // snapshot, so a large KB can never starve what the user just asked for.
  if (effectiveMentions.length) {
    const query = rawText.replace(/@\S+/g, '').trim().slice(0, 200);
    for (const sec of await loadMentionSections(conversation.user_id, query, effectiveMentions)) {
      pushSection(sec);
    }
  }
  const kbMentions = effectiveMentions.filter((m) => m.type === 'kb');
  const kbCtx = kbMentions.length
    ? await loadKnowledgeContext(conversation.user_id, kbMentions.map((m) => m.id!))
    : await loadKnowledgeContext(conversation.user_id);
  if (kbCtx) pushSection(kbCtx);
  const hasZohoBooksMention = effectiveMentions.some((m) => m.type === 'connector' && m.provider === 'zoho_books');
  if (!hasZohoBooksMention) {
    const isBooksQuestion = looksLikeZohoBooksQuestion(rawText);
    let autoOrgId = detectZohoOrgIdFromText(rawText);
    // A bare long number (phone/PIN/date) is not an org id without context.
    if (autoOrgId && !isBooksQuestion && !hasZohoOrgContext(rawText)) autoOrgId = undefined;
    if (!autoOrgId && isBooksQuestion) {
      const conn = await getZohoConnection(conversation.user_id).catch(() => null);
      if (conn?.status === 'connected') autoOrgId = conn.external_org_id || undefined;
    }
    if (autoOrgId) {
      const zohoSection = await loadZohoBooksLiveSection(conversation.user_id, autoOrgId).catch(
        (e) => `[Zoho Books: उपलब्ध नहीं — ${mentionErrorText(e)}]`
      );
      const isLiveSection = zohoSection.startsWith('[Zoho Books (live)]');
      // Suppress not-connected/no-data placeholders on incidental triggers;
      // keep them for explicit Books questions so the agent cannot fabricate.
      if (zohoSection && (isLiveSection || isBooksQuestion)) {
        pushSection(zohoSection);
      }
    }
  }
  if (!sections.length) return userMessages;
  return [{ role: 'system', content: sections.join('\n\n') }, ...userMessages];
}
