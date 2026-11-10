/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot Conversational Service — Cloud Platform Style AI Staff
 * Executes tools, persists chat sessions, and automates background policies.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';
import { CopilotTools, CopilotToolResult } from './ai-copilot.tools';
import { PolicyService } from './policy.service';
import { aiOrchestrator } from '../ai/ai.orchestrator';

export interface CopilotChatResponse {
  conversationId: string;
  reply: string;
  toolsCalled: Array<{ name: string; result: any }>;
  uiCardType?: CopilotToolResult['uiCardType'];
  uiData?: any;
}

export class AiCopilotService {
  public static async getOrCreateConversation(
    orgId: string,
    userId: string,
    conversationId?: string,
    initialTitle?: string
  ): Promise<string> {
    if (conversationId) {
      const res = await db.query(
        `SELECT id FROM ai_chat_conversations WHERE org_id = $1 AND id = $2`,
        [orgId, conversationId]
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

    // Save user message
    await db.query(
      `INSERT INTO ai_chat_messages (conversation_id, org_id, role, content)
       VALUES ($1, $2, 'user', $3)`,
      [convId, orgId, text]
    );

    let reply = '';
    const toolsCalled: Array<{ name: string; result: any }> = [];
    let uiCardType: CopilotToolResult['uiCardType'] | undefined;
    let uiData: any = undefined;

    const lower = text.toLowerCase();

    // 1. Policy Automation Request ("har somwar...", "har roj...", "automate...", "policy banao")
    if (/(har\s+(somwar|mangal|budh|guru|shukra|shani|ravivar|roj|mahine)|automate|policy\s+banao|niyam\s+banao)/i.test(lower)) {
      try {
        const created = await PolicyService.create(orgId, text, userId, true);
        const saved = created.record;

        toolsCalled.push({ name: 'policy.create_and_activate', result: saved });
        uiCardType = 'policy';
        uiData = saved;
        reply = `Niyam safalta-purvak sakriya (ACTIVE) kar diya gaya hai:\n\n` +
          `• **Niyam:** ${saved.name}\n` +
          `• **Tool:** \`${saved.policy?.action?.tool || 'autonomous_action'}\`\n` +
          `• **Autonomy:** \`${saved.autonomy}\`\n\n` +
          `Yeh ab backend me nirdharit samay par 24x7 satat swa-chalan (autonomous) se chalega.`;
      } catch (err: any) {
        reply = `Policy compile karne me samasya aayi: ${err.message || 'Kripya saral bhasha me samay aur karya likhein.'}`;
      }
    }
    // 2. Overdue Invoices / Billing Inquiry
    else if (/(invoice|bill|overdue|bakaya|payment\s+pending|pending\s+amount)/i.test(lower)) {
      const toolRes = await CopilotTools.getOverdueInvoices(orgId);
      toolsCalled.push({ name: toolRes.tool, result: toolRes.data });
      uiCardType = toolRes.uiCardType;
      uiData = toolRes.data;
      reply = `${toolRes.summary}\n\nNiche sabhi overdue invoices ka vivaran diya gaya hai:`;
    }
    // 3. Attendance & Absentees
    else if (/(absent|anupasthit|attendance|chhutti|gayab)/i.test(lower)) {
      const toolRes = await CopilotTools.getTodayAbsentees(orgId);
      toolsCalled.push({ name: toolRes.tool, result: toolRes.data });
      uiCardType = toolRes.uiCardType;
      uiData = toolRes.data;
      reply = `${toolRes.summary}`;
    }
    // 4. Desk Support Tickets
    else if (/(ticket|desk|support|complaint|shikayat|sla)/i.test(lower)) {
      const toolRes = await CopilotTools.getOpenTickets(orgId);
      toolsCalled.push({ name: toolRes.tool, result: toolRes.data });
      uiCardType = toolRes.uiCardType;
      uiData = toolRes.data;
      reply = `${toolRes.summary}`;
    }
    // 5. CRM Deals & Sales Pipeline
    else if (/(deal|lead|pipeline|sales|crm|conversion)/i.test(lower)) {
      const toolRes = await CopilotTools.getDealsPipeline(orgId);
      toolsCalled.push({ name: toolRes.tool, result: toolRes.data });
      uiCardType = toolRes.uiCardType;
      uiData = toolRes.data;
      reply = `${toolRes.summary}`;
    }
    // 6. Conversational Intelligence Fallback
    else {
      try {
        const aiRes = await aiOrchestrator.generateText({
          prompt: text,
          systemInstruction:
            'Aap NASVEN ke samprabhu (sovereign) AI Staff Copilot hain. ' +
            'Aap sanstha ke prabandhak ki sahayata karte hain. ' +
            'Aap LMS (School ERP), Books (GST Billing), CRM, Desk (Support), aur Astrology me saksham hain. ' +
            'Hamesha aadarpoorvak, spasht aur sankshipt Hindi ya English me uttar dein.',
          maxTokens: 500,
        });
        reply = aiRes.text || 'Mai aapke aadesh ko samajh gaya hoon. Kripya batayein mai aapki kya sahayata kar sakta hoon?';
      } catch {
        reply = 'Namaste! Mai NASVEN AI Staff Copilot hoon. Aap mujhse overdues, attendance, support tickets, ya kisi bhi niyam ko automate karne ka nirdesh de sakte hain.';
      }
    }

    // Save assistant message
    await db.query(
      `INSERT INTO ai_chat_messages (conversation_id, org_id, role, content, tool_calls, tool_results)
       VALUES ($1, $2, 'assistant', $3, $4, $5)`,
      [convId, orgId, reply, JSON.stringify(toolsCalled), JSON.stringify(uiData || {})]
    );

    // Update conversation timestamp
    await db.query(
      `UPDATE ai_chat_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [convId]
    );

    return {
      conversationId: convId,
      reply,
      toolsCalled,
      uiCardType,
      uiData,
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
