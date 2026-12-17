/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Streaming run via LangGraph `runs/stream` (messages mode). Upstream
 * chunks carry cumulative text per message id, so deltas are derived by
 * prefix-diff. Yields {type:'delta'} events then a final {type:'done'}.
 */

import { CoworkError, CoworkConversationRow } from './cowork.types';
import { setThreadId } from './cowork.service';
import {
  ChatContent,
  ensureAssistant,
  ensureThreadId,
  invalidateAssistant,
  lgFetch,
  withUserSkillsContext,
} from './cowork-langgraph';
import { integrations } from '../../core/config/env.integrations';
import { env } from '../../core/config/env';
import { recordUsage } from './cowork-usage.service';

export type CoworkStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; reply: string };

function chunkText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((b) =>
        b && typeof b === 'object' && 'text' in (b as Record<string, unknown>)
          ? String((b as Record<string, unknown>).text ?? '')
          : ''
      )
      .join('');
  }
  return '';
}

async function lgStreamFetch(
  path: string,
  body: string,
  signal?: AbortSignal
): Promise<Response> {
  const base = integrations.coworkLanggraphUrl();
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
  try {
    return await fetch(`${base}${path}`, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(secret ? { 'x-cowork-secret': secret } : {}),
      },
      body,
      signal,
    });
  } catch {
    throw new CoworkError(502, 'AGENT_UNAVAILABLE', 'एजेंट सेवा उपलब्ध नहीं है');
  }
}

export async function* streamConversationMessage(
  conversation: CoworkConversationRow,
  content: ChatContent,
  signal?: AbortSignal
): AsyncGenerator<CoworkStreamEvent> {
  const startedAt = Date.now();
  try {
  const payloadMessages = await withUserSkillsContext(conversation, content);
  for (let attempt = 0; attempt < 2; attempt++) {
    const assistantId = await ensureAssistant(conversation.graph_id);
    const threadId = await ensureThreadId(conversation);
    const res = await lgStreamFetch(
      `/threads/${threadId}/runs/stream`,
      JSON.stringify({
        assistant_id: assistantId,
        input: { messages: payloadMessages },
        stream_mode: ['messages'],
      }),
      signal
    );
    if (res.status === 404 && attempt === 0) {
      // Thread or assistant vanished (service restart) - recreate both once.
      invalidateAssistant(conversation.graph_id);
      conversation.langgraph_thread_id = null;
      await setThreadId(conversation.user_id, conversation.id, null);
      continue;
    }
    if (!res.ok || !res.body) {
      throw new CoworkError(
        502,
        'AGENT_UPSTREAM_ERROR',
        `एजेंट सेवा से उत्तर नहीं मिला (HTTP ${res.status})`
      );
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const lastById = new Map<string, string>();
    let finalReply = '';
    const lastUsage = { tokensIn: 0, tokensOut: 0 };

    const handlePayload = (payload: string): CoworkStreamEvent[] => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(payload);
      } catch {
        return [];
      }
      if (!Array.isArray(parsed)) return [];
      const events: CoworkStreamEvent[] = [];
      for (const item of parsed) {
        const msg = item as { type?: string; id?: string; content?: unknown };
        if (!msg || msg.type !== 'ai') continue;
        const text = chunkText(msg.content);
        if (!text) continue;
        const id = typeof msg.id === 'string' && msg.id ? msg.id : 'last';
        const prev = lastById.get(id) ?? '';
        const delta = text.startsWith(prev) ? text.slice(prev.length) : text;
        lastById.set(id, text);
        const u = (msg as { usage_metadata?: Record<string, unknown> }).usage_metadata;
        if (u && typeof u === 'object') {
          const inp = u.input_tokens ?? u.prompt_tokens;
          const out = u.output_tokens ?? u.completion_tokens;
          if (typeof inp === 'number' && Number.isFinite(inp)) lastUsage.tokensIn = inp;
          if (typeof out === 'number' && Number.isFinite(out)) lastUsage.tokensOut = out;
        }
        if (text.length > 200_000) {
          throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट उत्तर अत्यधिक बड़ा है');
        }
        finalReply = text;
        if (delta) events.push({ type: 'delta', text: delta });
      }
      return events;
    };

    const drainLines = function* (block: string): Generator<CoworkStreamEvent> {
      for (const line of block.split('\n')) {
        if (line.startsWith('data:')) {
          yield* handlePayload(line.slice(5).trim());
        }
      }
    };

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        if (buffer.length > 1_000_000) {
          throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट उत्तर अत्यधिक बड़ा है');
        }
        let idx = buffer.indexOf('\n\n');
        while (idx >= 0) {
          const block = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          yield* drainLines(block);
          idx = buffer.indexOf('\n\n');
        }
      }
      if (buffer.trim()) yield* drainLines(buffer);
    } finally {
      try {
        await reader.cancel();
      } catch {
        /* already closed */
      }
      try {
        reader.releaseLock();
      } catch {
        /* already released */
      }
    }
    if (!finalReply) {
      throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट का उत्तर खाली आया');
    }
    await recordUsage({
      userId: conversation.user_id,
      eventType: 'message_streamed',
      conversationId: conversation.id,
      agentId: conversation.agent_id,
      graphId: conversation.graph_id,
      tokensIn: lastUsage.tokensIn,
      tokensOut: lastUsage.tokensOut,
      latencyMs: Date.now() - startedAt,
    });
    yield { type: 'done', reply: finalReply };
    return;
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
      metadata: { streamed: true },
    });
    throw e;
  }
}

/* Thread read/delete helpers (moved from cowork-langgraph.ts). */

export async function fetchThreadMessages(
  conversation: CoworkConversationRow
): Promise<unknown[]> {
  if (!conversation.langgraph_thread_id) return [];
  const res = await lgFetch(
    `/threads/${conversation.langgraph_thread_id}/state`,
    {},
    15000
  );
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as
    | { values?: { messages?: unknown[] }; messages?: unknown[] }
    | null;
  return data?.values?.messages ?? data?.messages ?? [];
}

/** Best-effort upstream thread deletion (privacy on conversation delete). */
export async function deleteLangGraphThread(
  conversation: CoworkConversationRow
): Promise<boolean> {
  const threadId = conversation.langgraph_thread_id;
  if (!threadId) return false;
  try {
    const res = await lgFetch(`/threads/${threadId}`, { method: 'DELETE' }, 10000);
    return res.ok;
  } catch {
    return false;
  }
}
