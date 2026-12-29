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
import { deleteLangGraphThread, fetchThreadMessagesDetailed, threadMessagesForClient } from './cowork-thread';
import { CoworkError, type ChatMention } from './cowork.types';
import { createCoworkSseBody } from './cowork-stream-response';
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
    const stream = createCoworkSseBody(iterator, () =>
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
}
