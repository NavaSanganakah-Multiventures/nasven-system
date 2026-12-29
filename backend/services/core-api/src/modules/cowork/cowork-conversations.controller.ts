/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork conversations controller — CRUD, send, and SSE stream send.
 * Stream: upstream deltas forwarded as data JSON; 15s keep-alive pings;
 * client disconnect cancels the upstream run via the request signal.
 */

import { Context } from 'hono';
import * as svc from './cowork.service';
import { sendConversationMessage } from './cowork-langgraph';
import {
  streamConversationMessage,
  type CoworkStreamEvent,
} from './cowork-stream';
import { deleteLangGraphThread, fetchThreadMessagesDetailed, threadMessagesForClient } from './cowork-thread';
import { CoworkError, type ChatMention } from './cowork.types';
import { logger } from '../../core/observability/logger';
import { validateContent } from './cowork-validate';
import { body, fail, ok, optionalString, param, userId } from './cowork-http';
import { isAiProvider } from './cowork-ai';
import { parseChatMentions } from './cowork-chat-context';

export function aiProviderOverride(b: Record<string, unknown>): string | undefined {
  const value = optionalString(b, 'aiProvider', 40);
  if (value && !isAiProvider(value)) {
    throw new CoworkError(400, 'AI_PROVIDER_NOT_CONFIGURED', 'चुना हुआ AI प्रदाता समर्थित नहीं है');
  }
  return value || undefined;
}

export class CoworkConversationsController {
  public static async createConversation(c: Context) {
    try {
      const b = await body(c);
      const agentId = typeof b.agentId === 'string' && b.agentId ? b.agentId : null;
      const row = await svc.createConversation(userId(c), agentId);
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async listConversations(c: Context) {
    try {
      const limit = Number(c.req.query('limit') ?? 30);
      return ok(c, await svc.listConversations(userId(c), Number.isFinite(limit) ? limit : 30));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async getConversation(c: Context) {
    try {
      const uid = userId(c);
      const conversation = await svc.getConversation(uid, param(c, 'id'));
      // History-load failure must be flagged (messagesStale), never silently
      // rendered as an empty chat — that looks like lost history (H3).
      const detailed = await fetchThreadMessagesDetailed(conversation);
      // System context snapshots and tool messages are internal prompt
      // plumbing — never surface them as chat bubbles (see service helper).
      const messages = threadMessagesForClient(detailed.messages);
      return ok(c, { conversation, messages, messagesStale: detailed.stale, messagesStaleReason: detailed.staleReason });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteConversation(c: Context) {
    try {
      const uid = userId(c);
      const conversation = await svc.getConversation(uid, param(c, 'id'));
      // Best-effort: remove the upstream thread so prompts do not linger
      // in the LangGraph checkpointer after a user deletes the chat.
      await deleteLangGraphThread(conversation).catch(() => undefined);
      await svc.deleteConversation(uid, conversation.id);
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async sendMessage(c: Context) {
    try {
      const uid = userId(c);
      const conversation = await svc.getConversation(uid, param(c, 'id'));
      const b = await body(c);
      const { content, firstText } = validateContent(b.content);
      const reply = await sendConversationMessage(conversation, content, aiProviderOverride(b), parseChatMentions(b.mentions));
      await svc.touchConversation(uid, conversation.id, firstText);
      return ok(c, { reply, conversationId: conversation.id });
    } catch (e) {
      return fail(c, e);
    }
  }

  /** SSE stream of the same send; events: delta / done / error as data JSON. */
  public static async sendMessageStream(c: Context) {
    let conversation: Awaited<ReturnType<typeof svc.getConversation>>;
    let content: Parameters<typeof streamConversationMessage>[1];
    let firstText: string | undefined;
    let aiOverride: string | undefined;
    let mentions: ChatMention[] | undefined;
    try {
      const uid = userId(c);
      conversation = await svc.getConversation(uid, param(c, 'id'));
      const b = await body(c);
      const validated = validateContent(b.content);
      content = validated.content;
      firstText = validated.firstText;
      aiOverride = aiProviderOverride(b);
      mentions = parseChatMentions(b.mentions);
    } catch (e) {
      return fail(c, e);
    }
    const iterator = streamConversationMessage(
      conversation,
      content,
      c.req.raw.signal,
      aiOverride,
      mentions
    )[Symbol.asyncIterator]();
    const stream = CoworkConversationsController.createCoworkSseBody(iterator, () =>
      svc.touchConversation(conversation.user_id, conversation.id, firstText)
    );
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  /** Terminal reply survives best-effort metadata latency and late cleanup errors. */
  public static createCoworkSseBody(
    iterator: AsyncIterator<CoworkStreamEvent>,
    touchConversation: () => Promise<void>,
    metadataWaitMs = 1000
  ): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder();
    let exhausted = false;
    let closing: Promise<unknown> | undefined;
    const closeIterator = async () => {
      if (exhausted) return;
      closing ??= Promise.resolve().then(() => iterator.return?.(undefined as never)).catch(() => undefined);
      await closing;
    };
    return new ReadableStream<Uint8Array>({
      start: async (controller) => {
        const enqueue = (chunk: string): boolean => {
          try {
            controller.enqueue(encoder.encode(chunk));
            return true;
          } catch {
            return false;
          }
        };
        let terminal: Extract<CoworkStreamEvent, { type: 'done' }> | undefined;
        let touchNeeded = false;
        try {
          // One pending next(); keep-alive comments do not reset client idle.
          let pending = iterator.next();
          for (;;) {
            let pingTimer: ReturnType<typeof setTimeout> | undefined;
            const ping = new Promise<{ kind: 'ping' }>((resolve) => {
              pingTimer = setTimeout(() => resolve({ kind: 'ping' }), 15000);
            });
            const raced = await Promise.race([
              pending.then((v) => ({ kind: 'next' as const, v })),
              ping,
            ]).finally(() => clearTimeout(pingTimer));
            if (raced.kind === 'ping') {
              if (!enqueue(': ping\n\n')) break;
              continue;
            }
            if (raced.v.done) {
              exhausted = true;
              break;
            }
            // Upstream EOF, final reply validation and usage precede done.
            if (raced.v.value.type === 'done') terminal ??= raced.v.value;
            else if (!terminal && !enqueue(`data: ${JSON.stringify(raced.v.value)}\n\n`)) break;
            pending = iterator.next();
          }
          touchNeeded = true;
        } catch (e) {
          if (terminal?.reply.trim()) {
            logger.warn('cowork_stream_late_cleanup_failed');
            touchNeeded = true;
          } else {
            terminal = undefined;
            const message =
              e instanceof CoworkError ? e.message : 'एजेंट सेवा से उत्तर नहीं मिला';
            const code = e instanceof CoworkError ? e.code : 'AGENT_UPSTREAM_ERROR';
            enqueue(`data: ${JSON.stringify({ type: 'error', code, message })}\n\n`);
          }
        } finally {
          if (touchNeeded) {
            // Fast metadata updates precede done to avoid a title refresh race;
            // optional metadata cannot indefinitely block a completed reply.
            let metadataTimer: ReturnType<typeof setTimeout> | undefined;
            await Promise.race([
              Promise.resolve().then(touchConversation).catch(() => undefined),
              new Promise<void>((resolve) => {
                metadataTimer = setTimeout(() => {
                  logger.warn('cowork_stream_metadata_timeout');
                  resolve();
                }, metadataWaitMs);
              }),
            ]).finally(() => clearTimeout(metadataTimer));
          }
          if (terminal) enqueue(`data: ${JSON.stringify(terminal)}\n\n`);
          await closeIterator();
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      },
      cancel: closeIterator,
    });
  }
}
