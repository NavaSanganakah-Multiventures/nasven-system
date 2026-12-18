/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Per-conversation chat context (extracted from cowork-langgraph.ts,
 * Rule 12): owner's skills (skill_agent only) plus knowledge-base
 * documents from every graph, so the agent can read content attached
 * via URLs, MCP tools, custom APIs and OAuth connectors.
 */

import { CoworkConversationRow, CoworkKbWithDocs } from './cowork.types';
import { loadUserSkillsContext } from './cowork-skills.service';
import { listKnowledgeBases } from './cowork-kb.service';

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

function finishKnowledgeContext(parts: string[]): string {
  if (!parts.length) return '';
  return [
    'उपयोगकर्ता के ज्ञान आधार दस्तावेज़ (GitHub/Zoho/Gmail/Drive/Slack/Notion/MCP/API/URL से जोड़े गए सहित) — प्रश्न इनसे जुड़ा हो तो उत्तर इन्हीं पर आधारित होना चाहिए:',
    '',
    parts.join('\n\n---\n\n'),
  ].join('\n');
}

export function formatKnowledgeContext(kbs: CoworkKbWithDocs[]): string {
  const parts: string[] = [];
  let used = 0;
  for (const kb of kbs) {
    if (parts.length >= KB_CONTEXT_MAX_DOCS) break;
    for (const doc of kb.documents ?? []) {
      if (parts.length >= KB_CONTEXT_MAX_DOCS) break;
      const body = (doc.body ?? '').slice(0, KB_DOC_MAX_CHARS);
      const chunk = `[ज्ञान आधार: ${kb.name}] ${doc.title} (स्रोत: ${doc.source ?? 'manual'})\n${body}`;
      if (parts.length && used + chunk.length > KB_CONTEXT_MAX_CHARS) return finishKnowledgeContext(parts);
      parts.push(chunk);
      used += chunk.length;
    }
  }
  return finishKnowledgeContext(parts);
}

export async function loadKnowledgeContext(userId: string): Promise<string> {
  try {
    return formatKnowledgeContext(await listKnowledgeBases(userId));
  } catch {
    return '';
  }
}

/**
 * Per-conversation context: the owner's OWN enabled skills (skill_agent
 * only, as before) plus knowledge-base documents (every graph). System
 * skills reach the agent via its files; other users' data never enters.
 */
export async function withConversationContext(
  conversation: CoworkConversationRow,
  content: string | Array<Record<string, unknown>>
): Promise<Array<{ role: string; content: unknown }>> {
  const userMessages = [{ role: 'user', content }];
  const sections: string[] = [];
  if (conversation.graph_id === 'skill_agent') {
    const skillsCtx = await loadUserSkillsContext(conversation.user_id).catch(() => '');
    if (skillsCtx) sections.push(skillsCtx);
  }
  const kbCtx = await loadKnowledgeContext(conversation.user_id);
  if (kbCtx) sections.push(kbCtx);
  if (!sections.length) return userMessages;
  return [{ role: 'system', content: sections.join('\n\n') }, ...userMessages];
}
