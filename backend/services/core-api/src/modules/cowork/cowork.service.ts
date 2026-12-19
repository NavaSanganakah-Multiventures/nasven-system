/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork core service — agents + conversations (migration 0089).
 * Skills/schedules/knowledge live in sibling services; graph execution in
 * cowork-langgraph.ts / cowork-stream.ts. Identity stays in core-api.
 */

import { db } from '../../core/db/pool';
import { recordUsage } from './cowork-usage.service';
import {
  CoworkAgentRow,
  CoworkConversationRow,
  CoworkError,
  DEFAULT_CONVERSATION_TITLE,
} from './cowork.types';

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

export function graphForSkills(skills: string[]): string {
  return skills && skills.length ? 'skill_agent' : 'chat_agent';
}

export function extractReplyText(messages: unknown[]): string {
  if (!Array.isArray(messages)) return '';
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i] as { type?: string; role?: string; content?: unknown };
    if (!m || (m.type !== 'ai' && m.role !== 'assistant')) continue;
    if (typeof m.content === 'string' && m.content.trim()) return m.content;
    if (Array.isArray(m.content)) {
      const text = m.content
        .map((b) =>
          b && typeof b === 'object' && 'text' in (b as Record<string, unknown>)
            ? String((b as Record<string, unknown>).text ?? '')
            : ''
        )
        .join('')
        .trim();
      if (text) return text;
    }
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
    if (!text.trim()) continue;
    out.push({ role: kind === 'ai' || kind === 'assistant' ? 'assistant' : 'user', text });
  }
  return out;
}

export async function getAgent(
  userId: string,
  id: string
): Promise<CoworkAgentRow> {
  const rows = await q<CoworkAgentRow>(
    'SELECT * FROM cowork_agents WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows[0]) throw new CoworkError(404, 'NOT_FOUND', 'सहायक नहीं मिला');
  return rows[0];
}

const MAX_CONVERSATIONS_PER_USER = 1000;

/* ---------------- Conversations ---------------- */

export async function createConversation(
  userId: string,
  agentId?: string | null
): Promise<CoworkConversationRow> {
  const convCount = await q<{ c: number }>(
    'SELECT COUNT(*)::int AS c FROM cowork_conversations WHERE user_id = $1',
    [userId]
  );
  if ((convCount[0]?.c ?? 0) >= MAX_CONVERSATIONS_PER_USER) {
    throw new CoworkError(
      409,
      'LIMIT_EXCEEDED',
      `वार्तालाप सीमा पूर्ण है (अधिकतम ${MAX_CONVERSATIONS_PER_USER}) — पुरानी वार्ता हटाइए`
    );
  }
  let graphId = 'chat_agent';
  if (agentId) {
    const agent = await getAgent(userId, agentId);
    graphId = agent.graph_id;
  }
  const rows = await q<CoworkConversationRow>(
    `INSERT INTO cowork_conversations (user_id, agent_id, graph_id, title)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [userId, agentId ?? null, graphId, DEFAULT_CONVERSATION_TITLE]
  );
  await recordUsage({
    userId,
    eventType: 'conversation_created',
    conversationId: rows[0].id,
    agentId: agentId ?? null,
    graphId,
  });
  return rows[0];
}

export async function listConversations(
  userId: string,
  limit = 30
): Promise<CoworkConversationRow[]> {
  const safeLimit = Math.min(Math.max(Math.floor(limit) || 30, 1), 100);
  return q<CoworkConversationRow>(
    'SELECT * FROM cowork_conversations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT $2',
    [userId, safeLimit]
  );
}

export async function getConversation(
  userId: string,
  id: string
): Promise<CoworkConversationRow> {
  const rows = await q<CoworkConversationRow>(
    'SELECT * FROM cowork_conversations WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows[0]) throw new CoworkError(404, 'NOT_FOUND', 'वार्तालाप नहीं मिला');
  return rows[0];
}

export async function deleteConversation(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_conversations WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'वार्तालाप नहीं मिला');
}

export async function touchConversation(
  userId: string,
  id: string,
  firstText?: string
): Promise<void> {
  if (firstText) {
    await q(
      `UPDATE cowork_conversations
       SET updated_at = CURRENT_TIMESTAMP,
           title = CASE WHEN title = $3 THEN $4 ELSE title END
       WHERE id = $1 AND user_id = $2`,
      [id, userId, DEFAULT_CONVERSATION_TITLE, firstText.slice(0, 60)]
    );
  } else {
    await q(
      'UPDATE cowork_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
  }
}

export async function setThreadId(
  userId: string,
  conversationId: string,
  threadId: string | null
): Promise<void> {
  await q('UPDATE cowork_conversations SET langgraph_thread_id = $3 WHERE id = $1 AND user_id = $2', [
    conversationId,
    userId,
    threadId,
  ]);
}

/** Atomic first-writer claim for langgraph_thread_id (parallel first sends). */
export async function setThreadIdIfUnset(
  userId: string,
  conversationId: string,
  threadId: string
): Promise<boolean> {
  const rows = await q<{ langgraph_thread_id: string }>(
    `UPDATE cowork_conversations SET langgraph_thread_id = $3
     WHERE id = $1 AND user_id = $2 AND langgraph_thread_id IS NULL
     RETURNING langgraph_thread_id`,
    [conversationId, userId, threadId]
  );
  return rows.length > 0;
}

export async function getThreadId(
  userId: string,
  conversationId: string
): Promise<string | null> {
  const rows = await q<{ langgraph_thread_id: string | null }>(
    'SELECT langgraph_thread_id FROM cowork_conversations WHERE id = $1 AND user_id = $2',
    [conversationId, userId]
  );
  return rows[0]?.langgraph_thread_id ?? null;
}
