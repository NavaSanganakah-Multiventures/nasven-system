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
} from './cowork-stream';
import { deleteLangGraphThread, fetchThreadMessages } from './cowork-thread';
import { CoworkError, type ChatMention } from './cowork.types';
import { validateContent } from './cowork-validate';
import { body, fail, ok, optionalString, param, userId } from './cowork-http';
import { isAiProvider } from './cowork-ai';
import { parseChatMentions } from './cowork-chat-context';

function aiProviderOverride(b: Record<string, unknown>): string | undefined {
  const value = optionalString(b, 'aiProvider', 40);
  return value && isAiProvider(value) ? value : undefined;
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
      const rawMessages = await fetchThreadMessages(conversation).catch(() => [] as unknown[]);
      const messages = (Array.isArray(rawMessages) ? rawMessages : [])
        .filter((m) => m && typeof m === 'object')
        .map((m) => {
          const msg = m as { type?: string; role?: string; content?: unknown };
          const role = msg.type === 'ai' || msg.role === 'assistant' ? 'assistant' : 'user';
          let text = '';
          if (typeof msg.content === 'string') text = msg.content;
          else if (Array.isArray(msg.content)) {
            text = msg.content
              .map((b) =>
                b && typeof b === 'object' && 'text' in (b as Record<string, unknown>)
                  ? String((b as Record<string, unknown>).text ?? '')
                  : ''
              )
              .join('');
          }
          return { role, text };
        })
        .filter((m) => m.text.trim());
      return ok(c, { conversation, messages });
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
    const encoder = new TextEncoder();
    const iterator = streamConversationMessage(
      conversation,
      content,
      c.req.raw.signal,
      aiOverride,
      mentions
    )[Symbol.asyncIterator]();
    const stream = new ReadableStream<Uint8Array>({
      start: async (controller) => {
        const enqueue = (chunk: string): boolean => {
          try {
            controller.enqueue(encoder.encode(chunk));
            return true;
          } catch {
            return false;
          }
        };
        try {
          // One pending next() at a time; idle 15s windows emit a keep-alive
          // comment frame so proxies/browsers never time the stream out
          // during long skill runs. The ping timer is cleared as soon as
          // either side wins, so cancelled streams leave no timers behind.
          let pending = iterator.next();
          for (;;) {
            let pingTimer: ReturnType<typeof setTimeout> | undefined;
            const ping = new Promise<{ kind: 'ping' }>((resolve) => {
              pingTimer = setTimeout(() => resolve({ kind: 'ping' }), 15000);
            });
            const raced = await Promise.race([
              pending.then((v) => ({ kind: 'next' as const, v })),
              ping,
            ]);
            clearTimeout(pingTimer);
            if (raced.kind === 'ping') {
              if (!enqueue(': ping\n\n')) break;
              continue;
            }
            if (raced.v.done) break;
            if (!enqueue(`data: ${JSON.stringify(raced.v.value)}\n\n`)) break;
            pending = iterator.next();
          }
          await svc
            .touchConversation(conversation.user_id, conversation.id, firstText)
            .catch(() => undefined);
        } catch (e) {
          const message =
            e instanceof CoworkError ? e.message : 'एजेंट सेवा से उत्तर नहीं मिला';
          enqueue(`data: ${JSON.stringify({ type: 'error', message })}\n\n`);
        } finally {
          try {
            await iterator.return?.(undefined as never);
          } catch {
            /* already finished */
          }
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      },
      cancel: async () => {
        try {
          await iterator.return?.(undefined as never);
        } catch {
          /* already finished */
        }
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  }
}
