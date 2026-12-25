/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork LangGraph thread read/delete helpers (split out of cowork-stream.ts
 * to stay under the Rule 12 line limit).
 */

import { CoworkConversationRow } from './cowork.types';
import { lgFetch } from './cowork-langgraph';
import { logger } from '../../core/observability/logger';

export interface ThreadMessagesResult {
  messages: unknown[];
  /** True when history could not be loaded (upstream error/unconfigured).
   *  Distinct from a genuinely empty thread so the UI can say "could not
   *  load" instead of showing an empty chat that looks like data loss. */
  stale: boolean;
  /** Why it is stale: 'gone' = upstream thread no longer exists (HTTP 404;
   *  a retry cannot restore it — the send path recreates the thread),
   *  'unavailable' = transient/config failure worth retrying. */
  staleReason: 'gone' | 'unavailable' | null;
}

export async function fetchThreadMessagesDetailed(
  conversation: CoworkConversationRow
): Promise<ThreadMessagesResult> {
  if (!conversation.langgraph_thread_id) return { messages: [], stale: false, staleReason: null };
  let res: Response;
  try {
    res = await lgFetch(
      `/threads/${conversation.langgraph_thread_id}/state`,
      {},
      15000
    );
  } catch (err) {
    logger.warn('cowork_thread_history_unavailable', {
      reason: 'fetch_failed',
      errorName: err instanceof Error ? err.name : 'unknown',
    });
    return { messages: [], stale: true, staleReason: 'unavailable' };
  }
  if (!res.ok) {
    logger.warn('cowork_thread_history_unavailable', { reason: 'http_error', status: res.status });
    return { messages: [], stale: true, staleReason: res.status === 404 ? 'gone' : 'unavailable' };
  }
  const data = (await res.json().catch(() => null)) as
    | { values?: { messages?: unknown }; messages?: unknown }
    | null;
  const messages = data?.values?.messages ?? data?.messages;
  if (!Array.isArray(messages)) {
    logger.warn('cowork_thread_history_unavailable', { reason: 'malformed_body' });
    return { messages: [], stale: true, staleReason: 'unavailable' };
  }
  return { messages, stale: false, staleReason: null };
}

export async function fetchThreadMessages(
  conversation: CoworkConversationRow
): Promise<unknown[]> {
  return (await fetchThreadMessagesDetailed(conversation)).messages;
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

/** Plain text of a LangGraph message content (string or text blocks). */
export function messageContentText(content: unknown): string {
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

/**
 * Maps raw LangGraph thread messages to the client-visible conversation.
 * System context snapshots (KB/connector live sections injected per turn)
 * and tool messages are NOT user-visible: they must never render as chat
 * bubbles when a conversation is reopened. Only human/ai turns survive.
 */
export function threadMessagesForClient(raw: unknown): Array<{ role: 'user' | 'assistant'; text: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ role: 'user' | 'assistant'; text: string }> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const msg = item as { type?: string; role?: string; content?: unknown };
    const kind = msg.type ?? msg.role;
    if (kind !== 'ai' && kind !== 'assistant' && kind !== 'human' && kind !== 'user') continue;
    const text = messageContentText(msg.content);
    if (!text.trim()) continue;
    const role = kind === 'ai' || kind === 'assistant' ? 'assistant' : 'user';
    // Collapse consecutive duplicate user turns left in older threads by
    // pre-dedupe stream->fallback retries (same text appended twice).
    const prev = out[out.length - 1];
    if (role === 'user' && prev && prev.role === 'user' && prev.text === text) continue;
    out.push({ role, text });
  }
  return out;
}

/**
 * True when the thread's last conversational turn is a human message with
 * exactly this text (system/tool turns in between are ignored). Used to
 * detect a retry of a send whose first attempt already appended the user
 * turn upstream (stream failed empty -> fallback would append it twice).
 */
export function lastConversationalIsHumanText(raw: unknown, userText: string): boolean {
  if (!Array.isArray(raw) || !userText.trim()) return false;
  for (let i = raw.length - 1; i >= 0; i--) {
    const item = raw[i] as { type?: string; role?: string; content?: unknown } | null;
    if (!item || typeof item !== 'object') continue;
    const kind = item.type ?? item.role;
    if (kind === 'ai' || kind === 'assistant') return false;
    if (kind !== 'human' && kind !== 'user') continue;
    return messageContentText(item.content) === userText;
  }
  return false;
}

/**
 * A failed stream attempt already appended the user turn to the thread
 * upstream; the fallback/manual retry must not append it a second time
 * (duplicate user bubbles on reopen). When the thread already ends with
 * this exact human text, drop the user entry and keep only any fresh
 * system context — the graph continues from the existing turn.
 * Best-effort: any failure returns the payload unchanged.
 */
export async function stripDuplicateUserTurn(
  conversation: CoworkConversationRow,
  payloadMessages: Array<{ role: string; content: unknown }>
): Promise<Array<{ role: string; content: unknown }>> {
  try {
    if (!conversation.langgraph_thread_id) return payloadMessages;
    const userEntry = payloadMessages.find((m) => m.role === 'user');
    if (!userEntry) return payloadMessages;
    const userText = messageContentText(userEntry.content);
    if (!userText.trim()) return payloadMessages;
    const raw = await fetchThreadMessages(conversation).catch(() => [] as unknown[]);
    if (!lastConversationalIsHumanText(raw, userText)) return payloadMessages;
    return payloadMessages.filter((m) => m.role !== 'user');
  } catch {
    return payloadMessages;
  }
}
