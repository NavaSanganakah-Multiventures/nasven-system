/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LangGraph client for the cowork python service (heavy-worker
 * langgraph_cowork). The python service is stateless (no users); identity
 * and conversation rows stay in core-api, only thread ids live here.
 * Streaming lives in cowork-stream.ts.
 */

import { integrations } from '../../core/config/env.integrations';
import { env } from '../../core/config/env';
import { CoworkError, CoworkConversationRow, CoworkKbWithDocs, VALID_GRAPHS } from './cowork.types';
import {
  extractReplyText,
  getThreadId,
  setThreadId,
  setThreadIdIfUnset,
} from './cowork.service';
import { loadUserSkillsContext } from './cowork-skills.service';
import { listKnowledgeBases } from './cowork-kb.service';
import { extractUsageFromMessages, recordUsage } from './cowork-usage.service';
import { providerHeaders, resolveUserAiProvider } from './cowork-ai';

function langgraphUrl(): string {
  return integrations.coworkLanggraphUrl();
}

/** Validate LangGraph base URL + production secret, return base URL. */
export function requireLanggraphBase(): string {
  const base = langgraphUrl();
  if (!base) {
    throw new CoworkError(
      503,
      'AGENT_NOT_CONFIGURED',
      'एजेंट सेवा अभी जुड़ी नहीं है (COWORK_LANGGRAPH_URL सेट करें)'
    );
  }
  const secret = integrations.coworkLanggraphSecret();
  if (!secret && env.NODE_ENV === 'production') {
    throw new CoworkError(
      503,
      'NOT_CONFIGURED',
      'COWORK_LANGGRAPH_SECRET production में आवश्यक है'
    );
  }
  return base;
}

/** Shared service auth headers (plus optional transient provider headers). */
export function langgraphHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const secret = integrations.coworkLanggraphSecret();
  return { ...extra, ...(secret ? { 'x-cowork-secret': secret } : {}) };
}

export async function lgFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs = 120000
): Promise<Response> {
  const base = requireLanggraphBase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${base}${path}`, {
      ...init,
      redirect: 'error',
      headers: langgraphHeaders(
        (init.headers as Record<string, string> | undefined) ?? {}
      ),
      signal: controller.signal,
    });
  } catch {
    throw new CoworkError(502, 'AGENT_UNAVAILABLE', 'एजेंट सेवा उपलब्ध नहीं है');
  } finally {
    clearTimeout(timer);
  }
}

export async function langgraphStatus(): Promise<{
  configured: boolean;
  reachable: boolean;
  secretConfigured: boolean;
  graphs: string[];
}> {
  const graphs = [...VALID_GRAPHS];
  const secretConfigured = Boolean(integrations.coworkLanggraphSecret());
  if (!langgraphUrl()) return { configured: false, reachable: false, secretConfigured, graphs };
  try {
    const res = await lgFetch('/ok', {}, 3000);
    return { configured: true, reachable: res.ok, secretConfigured, graphs };
  } catch {
    return { configured: true, reachable: false, secretConfigured, graphs };
  }
}

const assistantCache = new Map<string, string>();

/** Drop a cached assistant id (upstream restarted / graph redeployed). */
export function invalidateAssistant(graphId: string): void {
  assistantCache.delete(graphId);
}

export async function ensureAssistant(graphId: string): Promise<string> {
  const cached = assistantCache.get(graphId);
  if (cached) return cached;
  const res = await lgFetch('/assistants/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ graph_id: graphId, limit: 1 }),
  });
  if (!res.ok) {
    throw new CoworkError(
      502,
      'AGENT_UPSTREAM_ERROR',
      `एजेंट सेवा से उत्तर नहीं मिला (HTTP ${res.status})`
    );
  }
  const data = (await res.json().catch(() => null)) as unknown;
  const first = Array.isArray(data)
    ? (data[0] as { assistant_id?: string } | undefined)
    : (data as { assistants?: Array<{ assistant_id?: string }> } | null)?.assistants?.[0];
  if (!first?.assistant_id) {
    throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', `ग्राफ़ ${graphId} एजेंट सेवा पर नहीं मिला`);
  }
  assistantCache.set(graphId, first.assistant_id);
  return first.assistant_id;
}

export async function ensureThreadId(conversation: CoworkConversationRow): Promise<string> {
  if (conversation.langgraph_thread_id) return conversation.langgraph_thread_id;
  const res = await lgFetch('/threads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) {
    throw new CoworkError(
      502,
      'AGENT_UPSTREAM_ERROR',
      `वार्तालाप शुरू नहीं हो पाया (HTTP ${res.status})`
    );
  }
  const created = (await res.json().catch(() => null)) as { thread_id?: string } | null;
  if (!created?.thread_id) {
    throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'वार्तालाप शुरू नहीं हो पाया');
  }
  const claimed = await setThreadIdIfUnset(
    conversation.user_id,
    conversation.id,
    created.thread_id
  );
  if (claimed) {
    conversation.langgraph_thread_id = created.thread_id;
    return created.thread_id;
  }
  // Parallel first send won the claim; use the winner's thread.
  const winner = await getThreadId(conversation.user_id, conversation.id);
  if (winner) {
    conversation.langgraph_thread_id = winner;
    return winner;
  }
  conversation.langgraph_thread_id = created.thread_id;
  return created.thread_id;
}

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

async function loadKnowledgeContext(userId: string): Promise<string> {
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
  content: ChatContent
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

export type ChatContent = string | Array<Record<string, unknown>>;

export async function sendConversationMessage(
  conversation: CoworkConversationRow,
  content: ChatContent,
  aiProviderOverride?: string | null
): Promise<string> {
  const startedAt = Date.now();
  try {
  const payloadMessages = await withConversationContext(conversation, content);
  const aiHeaders = providerHeaders(await resolveUserAiProvider(conversation.user_id, aiProviderOverride));
  let threadId = conversation.langgraph_thread_id;
  for (let attempt = 0; attempt < 2; attempt++) {
    const assistantId = await ensureAssistant(conversation.graph_id);
    if (!threadId) threadId = await ensureThreadId(conversation);
    const res = await lgFetch(`/threads/${threadId}/runs/wait`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...aiHeaders },
      body: JSON.stringify({
        assistant_id: assistantId,
        input: { messages: payloadMessages },
      }),
    });
    if (res.status === 404 && attempt === 0) {
      // Thread or assistant vanished (service restart) - recreate both once.
      invalidateAssistant(conversation.graph_id);
      threadId = null;
      conversation.langgraph_thread_id = null;
      await setThreadId(conversation.user_id, conversation.id, null);
      continue;
    }
    if (!res.ok) {
      throw new CoworkError(
        502,
        'AGENT_UPSTREAM_ERROR',
        `एजेंट सेवा से उत्तर नहीं मिला (HTTP ${res.status})`
      );
    }
    const result = (await res.json().catch(() => null)) as { messages?: unknown[] } | null;
    const text = extractReplyText(result?.messages ?? []);
    if (!text) {
      throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट का उत्तर खाली आया');
    }
    const usage = extractUsageFromMessages(result?.messages ?? []);
    await recordUsage({
      userId: conversation.user_id,
      eventType: 'message_sent',
      conversationId: conversation.id,
      agentId: conversation.agent_id,
      graphId: conversation.graph_id,
      tokensIn: usage.tokensIn,
      tokensOut: usage.tokensOut,
      latencyMs: Date.now() - startedAt,
    });
    return text;
  }
  throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट सेवा से उत्तर नहीं मिला');
  } catch (e) {
    await recordUsage({
      userId: conversation.user_id,
      eventType: 'run_failed',
      conversationId: conversation.id,
      agentId: conversation.agent_id,
      graphId: conversation.graph_id,
      latencyMs: Date.now() - startedAt,
    });
    throw e;
  }
}

