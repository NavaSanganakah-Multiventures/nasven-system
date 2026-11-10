/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot Conversational Service — Cloud Platform Style AI Staff
 * Owns chat sessions and persistence; intent routing lives in
 * ai-copilot.intents.ts (Rule 12 compliant: Sub-250 lines modular service).
 */

import { db } from '../../core/db/pool';
import { isUuid } from '../../core/mesh/contact-resolver';
import { CopilotToolResult } from './ai-copilot.tools';
import { resolveIntentOutcome } from './ai-copilot.intents';

/** Hard cap on a single prompt: protects the model bill and the DB row size. */
export const MAX_MESSAGE_LENGTH = 2000;

export interface CopilotChatResponse {
  conversationId: string;
  reply: string;
  toolsCalled: Array<{ name: string; result: any }>;
  uiCardType?: CopilotToolResult['uiCardType'];
  uiData?: any;
}

export class AiCopilotService {
  /**
   * Resolves the conversation for this chat turn.
   *
   * A conversation belongs to exactly one (org_id, user_id) pair. Scoping the
   * lookup by org alone let any ADMIN/OWNER in the same organisation append
   * messages into a colleague's thread by passing its id; a foreign or unknown id
   * now simply starts a fresh conversation instead.
   */
  public static async getOrCreateConversation(
    orgId: string,
    userId: string,
    conversationId?: string,
    initialTitle?: string
  ): Promise<string> {
    if (conversationId && isUuid(conversationId)) {
      const res = await db.query(
        `SELECT id FROM ai_chat_conversations WHERE org_id = $1 AND user_id = $2 AND id = $3`,
        [orgId, userId, conversationId]
      );
      if (res.rows.length > 0) return res.rows[0].id;
    }

    const title = (initialTitle || 'New Conversation').slice(0, 80);
    const createRes = await db.query(
      `INSERT INTO ai_chat_conversations (org_id, user_id, title)
       VALUES ($1, $2, $3) RETURNING id`,
      [orgId, userId, title]
    );
    return createRes.rows[0].id;
  }

  public static async chat(
    orgId: string,
    userId: string,
    message: string,
    conversationId?: string
  ): Promise<CopilotChatResponse> {
    const text = message.trim();
    const convId = await this.getOrCreateConversation(orgId, userId, conversationId, text);

    await db.query(
      `INSERT INTO ai_chat_messages (conversation_id, org_id, role, content)
       VALUES ($1, $2, 'user', $3)`,
      [convId, orgId, text]
    );

    const outcome = await resolveIntentOutcome(orgId, userId, text);

    // tool_results is stored as an array because the column and the UI both
    // expect one; an object broke the history cards.
    const uiData = outcome.uiData;
    await db.query(
      `INSERT INTO ai_chat_messages (conversation_id, org_id, role, content, tool_calls, tool_results)
       VALUES ($1, $2, 'assistant', $3, $4, $5)`,
      [
        convId,
        orgId,
        outcome.reply,
        JSON.stringify(outcome.toolsCalled),
        JSON.stringify(Array.isArray(uiData) ? uiData : uiData ? [uiData] : []),
      ]
    );

    await db.query(
      `UPDATE ai_chat_conversations SET updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND org_id = $2 AND user_id = $3`,
      [convId, orgId, userId]
    );

    return {
      conversationId: convId,
      reply: outcome.reply,
      toolsCalled: outcome.toolsCalled,
      uiCardType: outcome.uiCardType,
      uiData: outcome.uiData,
    };
  }

  public static async listConversations(orgId: string, userId: string) {
    const res = await db.query(
      `SELECT id, title, created_at, updated_at
       FROM ai_chat_conversations
       WHERE org_id = $1 AND user_id = $2
       ORDER BY updated_at DESC LIMIT 30`,
      [orgId, userId]
    );
    return res.rows;
  }

  public static async getConversation(orgId: string, userId: string, conversationId: string) {
    const convRes = await db.query(
      `SELECT id, title, created_at, updated_at
       FROM ai_chat_conversations
       WHERE org_id = $1 AND id = $2 AND user_id = $3`,
      [orgId, conversationId, userId]
    );
    if (convRes.rows.length === 0) throw new Error('Conversation not found');

    const msgRes = await db.query(
      `SELECT id, role, content, tool_calls, tool_results, created_at
       FROM ai_chat_messages
       WHERE conversation_id = $1 AND org_id = $2
       ORDER BY created_at ASC`,
      [conversationId, orgId]
    );

    return {
      conversation: convRes.rows[0],
      messages: msgRes.rows,
    };
  }

  public static async deleteConversation(orgId: string, userId: string, conversationId: string) {
    const res = await db.query(
      `DELETE FROM ai_chat_conversations
       WHERE org_id = $1 AND id = $2 AND user_id = $3 RETURNING id`,
      [orgId, conversationId, userId]
    );
    return res.rows.length > 0;
  }
}
