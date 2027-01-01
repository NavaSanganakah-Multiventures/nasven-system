/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork LangGraph thread read/delete helpers (split out of cowork-stream.ts
 * to stay under the Rule 12 line limit).
 */

import { CoworkConversationRow, CoworkError } from './cowork.types';
import { ensureAssistant, invalidateAssistant, lgFetch } from './cowork-langgraph';
import { logger } from '../../core/observability/logger';

export interface ThreadMessagesResult {
  messages: unknown[];
  /** True when history could not be loaded (upstream error/unconfigured).
   *  Distinct from a genuinely empty thread so the UI can say "could not
   *  load" instead of showing an empty chat that looks like data loss. */
  stale: boolean;
  /** Why it is stale: 'gone' = upstream thread no longer exists (HTTP 404;
   *  preserve its ID until recovery or explicit new conversation),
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

/**
 * A 404 can be an obsolete assistant ID or an unavailable saved thread.
 * Never detach an existing conversation from its durable history. Retry only
 * when the same thread is readable and the assistant ID actually changed.
 */
export async function refreshAssistantAfterRun404(
  conversation: CoworkConversationRow, previousAssistant: string
): Promise<void> {
  invalidateAssistant(conversation.graph_id);
  const history = await fetchThreadMessagesDetailed(conversation);
  if (!conversation.langgraph_thread_id || history.stale) {
    throw new CoworkError(502, 'AGENT_THREAD_UNAVAILABLE',
      'पुराना वार्तालाप अभी उपलब्ध नहीं है। इतिहास फिर लोड करें या नया वार्तालाप शुरू करें।');
  }
  if (await ensureAssistant(conversation.graph_id) === previousAssistant) {
    throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR',
      'एजेंट सेवा से उत्तर नहीं मिला; पुराने वार्तालाप की पहचान नहीं बदली गई है।');
  }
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

type ContentPart = { type: 'text'; text: string } | { type: 'image'; mime: string; data: string };

/** Match only understood local text/base64 blocks, in order. Unknown or
 * external image references are not evidence of equality; never fetch them.
 * Canonical parts exist solely during comparison, never in client history. */
function contentParts(content: unknown): ContentPart[] | null {
  if (typeof content === 'string') return content.trim() ? [{ type: 'text', text: content }] : null;
  if (!Array.isArray(content)) return null;
  const parts: ContentPart[] = [];
  for (const value of content) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const block = value as Record<string, unknown>;
    if ((block.type === 'text' || block.type === undefined) && typeof block.text === 'string') {
      const last = parts[parts.length - 1];
      if (last?.type === 'text') last.text += block.text;
      else parts.push({ type: 'text', text: block.text });
      continue;
    }
    let mime: unknown, data: unknown;
    if (block.type === 'image') {
      mime = block.mimeType ?? block.mime_type;
      data = block.data ?? block.base64;
      if (block.source && typeof block.source === 'object') {
        const source = block.source as Record<string, unknown>;
        if (source.type !== 'base64') return null;
        mime = source.media_type;
        data = source.data;
      }
    } else if (block.type === 'image_url') {
      const imageUrl = block.image_url;
      const url = typeof imageUrl === 'string' ? imageUrl : (imageUrl as { url?: unknown } | null)?.url;
      if (typeof url !== 'string') return null;
      const prefix = /^data:(image\/(?:jpeg|png|webp|gif));base64,/.exec(url);
      if (!prefix) return null;
      mime = prefix[1]; data = url.slice(prefix[0].length);
    } else return null;
    if (typeof mime !== 'string' || !/^image\/(?:jpeg|png|webp|gif)$/.test(mime) ||
        typeof data !== 'string' || !data) return null;
    parts.push({ type: 'image', mime, data });
  }
  return parts.some(p => p.type === 'image' || p.text.trim()) ? parts : null;
}

function sameUserContent(a: unknown, b: unknown): boolean {
  const left = contentParts(a), right = contentParts(b);
  return !!left && !!right && left.length === right.length && left.every((part, i) => {
    const other = right[i];
    return part.type === 'text' ? other.type === 'text' && part.text === other.text
      : other.type === 'image' && part.mime === other.mime && part.data === other.data;
  });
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
  let previousUserContent: unknown;
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const msg = item as { type?: string; role?: string; content?: unknown };
    const kind = msg.type ?? msg.role;
    if (kind !== 'ai' && kind !== 'assistant' && kind !== 'human' && kind !== 'user') continue;
    const role = kind === 'ai' || kind === 'assistant' ? 'assistant' : 'user';
    const plain = messageContentText(msg.content);
    const text = plain.trim() ? plain : role === 'user' && contentParts(msg.content)?.some(p => p.type === 'image') ? '[छवि]' : '';
    if (!text) continue;
    // Collapse consecutive duplicate user turns left in older threads by
    // pre-dedupe retries (identical understood content appended twice).
    const prev = out[out.length - 1];
    if (role === 'user' && prev?.role === 'user' && sameUserContent(previousUserContent, msg.content)) continue;
    out.push({ role, text });
    previousUserContent = role === 'user' ? msg.content : undefined;
  }
  return out;
}

/**
 * True when the thread's last conversational turn is a human message with
 * exactly this understood content (system/tool turns are ignored). Used to
 * detect a retry of a send whose first attempt already appended the user
 * turn upstream (stream failed empty -> fallback would append it twice).
 */
export function lastConversationalMatchesUserContent(raw: unknown, content: unknown): boolean {
  if (!Array.isArray(raw)) return false;
  for (let i = raw.length - 1; i >= 0; i--) {
    const item = raw[i] as { type?: string; role?: string; content?: unknown } | null;
    if (!item || typeof item !== 'object') continue;
    const kind = item.type ?? item.role;
    if (kind === 'ai' || kind === 'assistant') return false;
    if (kind !== 'human' && kind !== 'user') continue;
    return sameUserContent(item.content, content);
  }
  return false;
}

/**
 * An unfinished attempt may have already appended the user turn upstream.
 * When the thread ends with the same understood human content, preserve the
 * existing retry behavior: omit the user entry and keep fresh system context.
 * This is content matching, not a request idempotency token. Evidence is
 * valid only for this thread; uncertain matches keep the original payload.
 */
export async function stripDuplicateUserTurn(
  conversation: CoworkConversationRow,
  payloadMessages: Array<{ role: string; content: unknown }>
): Promise<Array<{ role: string; content: unknown }>> {
  try {
    if (!conversation.langgraph_thread_id) return payloadMessages;
    const userEntry = payloadMessages.find((m) => m.role === 'user');
    if (!userEntry) return payloadMessages;
    const raw = await fetchThreadMessages(conversation).catch(() => [] as unknown[]);
    if (!lastConversationalMatchesUserContent(raw, userEntry.content)) return payloadMessages;
    return payloadMessages.filter((m) => m.role !== 'user');
  } catch {
    return payloadMessages;
  }
}
