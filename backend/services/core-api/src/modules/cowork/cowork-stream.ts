/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Streaming run via LangGraph `runs/stream` (messages mode). Upstream
 * chunks carry cumulative text per message id, so deltas are derived by
 * prefix-diff. Yields {type:'delta'} events then a final {type:'done'}.
 */

import { ChatMention, CoworkError, CoworkConversationRow } from './cowork.types';
import { setThreadId } from './cowork.service';
import {
  ChatContent,
  ensureAssistant,
  ensureThreadId,
  invalidateAssistant,
  langgraphHeaders,
  requireLanggraphBase,
} from './cowork-langgraph';
import { stripDuplicateUserTurn } from './cowork-thread';
import { withConversationContext } from './cowork-chat-context';
import { CHAT_REPLY_USAGE_SCOPE, extractUsageFromMessages, isCurrentChatUsageMessage, recordUsage } from './cowork-usage.service';
import { providerHeaders, resolveUserAiProvider } from './cowork-ai';
import { classifyLanggraphRunError, readAssistantStreamText, readLanggraphSseFrame } from './cowork-reply-text';
import { createCoworkRunDeadline } from './cowork-run-deadline';

export type CoworkStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; reply: string };

async function lgStreamFetch(
  path: string,
  body: string,
  deadline: ReturnType<typeof createCoworkRunDeadline>,
  extraHeaders: Record<string, string> = {}
): Promise<Response> {
  const base = requireLanggraphBase();
  deadline.throwIfAborted();
  try {
    return await deadline.wait(fetch(`${base}${path}`, {
      method: 'POST',
      redirect: 'error',
      headers: langgraphHeaders({
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...extraHeaders,
      }),
      body,
      signal: deadline.signal,
    }));
  } catch (error) {
    throw deadline.failure(error);
  }
}

export async function* streamConversationMessage(
  conversation: CoworkConversationRow,
  content: ChatContent,
  signal?: AbortSignal,
  aiProviderOverride?: string | null,
  mentions?: ChatMention[]
): AsyncGenerator<CoworkStreamEvent> {
  const startedAt = Date.now();
  try {
  const originalPayload = await withConversationContext(conversation, content, mentions);
  const dedupeThreadId = conversation.langgraph_thread_id;
  const payloadMessages = await stripDuplicateUserTurn(conversation, originalPayload);
  const aiHeaders = providerHeaders(await resolveUserAiProvider(conversation.user_id, aiProviderOverride));
  for (let attempt = 0; attempt < 2; attempt++) {
    const assistantId = await ensureAssistant(conversation.graph_id);
    const threadId = await ensureThreadId(conversation);
    const usageRunRef = conversation.graph_id === 'chat_agent' ? crypto.randomUUID() : undefined;
    const deadline = createCoworkRunDeadline(
      aiHeaders['x-cowork-ai-provider'] === 'local_ai' ? 90000 : 300000,
      signal
    );
    try {
    const res = await lgStreamFetch(
      `/threads/${threadId}/runs/stream`,
      JSON.stringify({
        ...(usageRunRef ? { config: { configurable: { nasven_usage_run: usageRunRef } } } : {}),
        assistant_id: assistantId,
        // Deduplication evidence belongs only to the thread that supplied it.
        input: { messages: threadId === dedupeThreadId ? payloadMessages : originalPayload },
        stream_mode: ['messages'],
      }),
      deadline,
      aiHeaders
    );
    if (res.status === 404 && attempt === 0) {
      void res.body?.cancel().catch(() => undefined);
      // Thread or assistant vanished (service restart) - recreate both once.
      invalidateAssistant(conversation.graph_id);
      conversation.langgraph_thread_id = null;
      await setThreadId(conversation.user_id, conversation.id, null);
      continue;
    }
    if (!res.ok || !res.body) {
      void res.body?.cancel().catch(() => undefined);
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
    let lastUsage = extractUsageFromMessages([]);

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
        // The ordinary chat wrapper is the only attributable final message;
        // never aggregate repeated provider callback/chunk metadata.
        if (isCurrentChatUsageMessage(item, usageRunRef)) lastUsage = extractUsageFromMessages([item], usageRunRef);
        const text = readAssistantStreamText(item);
        if (!text) continue;
        const msg = item as { id?: string };
        const id = typeof msg.id === 'string' && msg.id ? msg.id : 'last';
        const prev = lastById.get(id) ?? '';
        const delta = text.startsWith(prev) ? text.slice(prev.length) : text;
        lastById.set(id, text);
        if (text.length > 200_000) {
          throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट उत्तर अत्यधिक बड़ा है');
        }
        finalReply = text;
        if (delta) events.push({ type: 'delta', text: delta });
      }
      return events;
    };

    const drainLines = function* (block: string): Generator<CoworkStreamEvent> {
      const frame = readLanggraphSseFrame(block);
      if (frame.event === 'error') {
        const diagnostic = classifyLanggraphRunError(frame.data);
        throw new CoworkError(502, diagnostic.code, diagnostic.message);
      }
      if (frame.data) yield* handlePayload(frame.data);
    };

    try {
      for (;;) {
        deadline.throwIfAborted();
        const { done, value } = await deadline.wait(reader.read());
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        if (buffer.length > 1_000_000) {
          throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट उत्तर अत्यधिक बड़ा है');
        }
        let delimiter = /\r?\n\r?\n/.exec(buffer);
        while (delimiter) {
          const block = buffer.slice(0, delimiter.index);
          buffer = buffer.slice(delimiter.index + delimiter[0].length);
          yield* drainLines(block);
          delimiter = /\r?\n\r?\n/.exec(buffer);
        }
      }
      deadline.throwIfAborted();
      buffer += decoder.decode();
      if (buffer.trim()) yield* drainLines(buffer);
    } finally {
      try {
        // A stalled upstream cancellation must not hold the error response.
        void reader.cancel().catch(() => undefined);
      } catch {
        /* already closed */
      }
      try {
        reader.releaseLock();
      } catch {
        /* already released */
      }
    }
    if (!finalReply.trim()) {
      throw new CoworkError(502, 'AGENT_EMPTY_REPLY', 'एजेंट का उत्तर खाली आया');
    }
    await recordUsage({
      userId: conversation.user_id,
      eventType: 'message_streamed',
      conversationId: conversation.id,
      agentId: conversation.agent_id,
      graphId: conversation.graph_id,
      tokensIn: lastUsage.tokensIn,
      tokensOut: lastUsage.tokensOut,
      metadata: { usageScope: lastUsage.tokensIn === null ? 'unreported' : CHAT_REPLY_USAGE_SCOPE },
      latencyMs: Date.now() - startedAt,
    });
    yield { type: 'done', reply: finalReply };
    return;
    } finally {
      deadline.dispose();
    }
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
