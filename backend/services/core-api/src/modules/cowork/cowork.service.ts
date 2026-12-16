/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace service — agents, skills, schedules, knowledge bases and
 * conversations persisted in core-api's PostgreSQL (migration 0089).
 *
 * Identity rule: users/sessions live only here (core-api auth). The python
 * LangGraph service (heavy-worker/langgraph_cowork) is a stateless graph
 * executor reached over HTTP via COWORK_LANGGRAPH_URL; it never owns users.
 * Agents that carry skills run on the `skill_agent` graph (DeepAgents reads
 * SKILL.md files), plain agents on `chat_agent`.
 */

import { db } from '../../core/db/pool';

export class CoworkError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface CoworkAgentRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  skills: string[];
  graph_id: string;
  source: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkSkillRow {
  id: string;
  user_id: string | null;
  name: string;
  description: string;
  instructions: string | null;
  source: string;
  enabled: boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkScheduleRow {
  id: string;
  user_id: string;
  name: string;
  prompt: string;
  cron_expr: string;
  enabled: boolean;
  last_run_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkKbRow {
  id: string;
  user_id: string;
  name: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkKbDocumentRow {
  id: string;
  kb_id: string;
  user_id: string;
  title: string;
  body: string;
  created_at: string | Date;
}

export interface CoworkConversationRow {
  id: string;
  user_id: string;
  agent_id: string | null;
  graph_id: string;
  langgraph_thread_id: string | null;
  title: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export const DEFAULT_CONVERSATION_TITLE = 'नवीन वार्तालाप';
export const VALID_GRAPHS = ['chat_agent', 'skill_agent'] as const;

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

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

function notFound(what: string): CoworkError {
  return new CoworkError(404, 'NOT_FOUND', `${what} नहीं मिला`);
}

/* ---------------- Agents ---------------- */

interface AgentDefault {
  name: string;
  description: string;
  systemSkillName?: string;
}

const AGENT_DEFAULTS: AgentDefault[] = [
  {
    name: 'ज्योतिष विश्लेषक',
    description:
      'कुंडली, दशा और ग्रह-गति का समग्र विश्लेषण — जन्म विवरण लेकर पूरा विश्लेषण।',
    systemSkillName: 'समग्र ज्योतिष विश्लेषण पद्धति',
  },
  {
    name: 'ज्योतिष गणना सहायक',
    description:
      'सटीक गणनाएँ — कुंडली चार्ट, कुंडली मिलान, मुहूर्त और पंचांग, गणना इंजन स्क्रिप्टों से।',
    systemSkillName: 'ज्योतिष गणना इंजन',
  },
  {
    name: 'सामान्य सहायक',
    description: 'रोज़ के कार्य — लेखन, सारांश, प्रतिवेदन, सवाल-जवाब और मदद।',
  },
];

export async function listAgents(userId: string): Promise<CoworkAgentRow[]> {
  const existing = await q<CoworkAgentRow>(
    'SELECT * FROM cowork_agents WHERE user_id = $1 ORDER BY created_at ASC',
    [userId]
  );
  if (existing.length) return existing;

  // First visit: seed the three starter agents for this user.
  const systemSkills = await q<{ id: string; name: string }>(
    "SELECT id, name FROM cowork_skills WHERE source = 'system' AND user_id IS NULL"
  );
  const byName = new Map(systemSkills.map((s) => [s.name, s.id]));
  const inserted: CoworkAgentRow[] = [];
  for (const def of AGENT_DEFAULTS) {
    const skills = def.systemSkillName && byName.has(def.systemSkillName)
      ? [byName.get(def.systemSkillName) as string]
      : [];
    const rows = await q<CoworkAgentRow>(
      `INSERT INTO cowork_agents (user_id, name, description, skills, graph_id, source)
       VALUES ($1, $2, $3, $4::jsonb, $5, 'system') RETURNING *`,
      [userId, def.name, def.description, JSON.stringify(skills), graphForSkills(skills)]
    );
    if (rows[0]) inserted.push(rows[0]);
  }
  return inserted;
}

export async function createAgent(
  userId: string,
  input: { name: string; description: string; skills: string[]; graphId?: string }
): Promise<CoworkAgentRow> {
  const graphId = input.graphId && (VALID_GRAPHS as readonly string[]).includes(input.graphId)
    ? input.graphId
    : graphForSkills(input.skills);
  const rows = await q<CoworkAgentRow>(
    `INSERT INTO cowork_agents (user_id, name, description, skills, graph_id, source)
     VALUES ($1, $2, $3, $4::jsonb, $5, 'ui') RETURNING *`,
    [userId, input.name, input.description, JSON.stringify(input.skills), graphId]
  );
  return rows[0];
}

export async function updateAgent(
  userId: string,
  id: string,
  patch: { name?: string; description?: string; skills?: string[]; graphId?: string }
): Promise<CoworkAgentRow> {
  const current = await getAgent(userId, id);
  const sets: string[] = [];
  const params: unknown[] = [];
  const push = (col: string, val: unknown) => {
    params.push(val);
    sets.push(`${col} = $${params.length}`);
  };
  if (patch.name !== undefined) push('name', patch.name);
  if (patch.description !== undefined) push('description', patch.description);
  if (patch.skills !== undefined) push('skills', `${JSON.stringify(patch.skills)}::jsonb`);
  let graphId = current.graph_id;
  if (patch.graphId && (VALID_GRAPHS as readonly string[]).includes(patch.graphId)) {
    graphId = patch.graphId;
  } else if (patch.skills !== undefined) {
    graphId = graphForSkills(patch.skills);
  }
  push('graph_id', graphId);
  sets.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id, userId);
  const rows = await q<CoworkAgentRow>(
    `UPDATE cowork_agents SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND user_id = $${params.length} RETURNING *`,
    params
  );
  if (!rows[0]) throw notFound('सहायक');
  return rows[0];
}

export async function getAgent(userId: string, id: string): Promise<CoworkAgentRow> {
  const rows = await q<CoworkAgentRow>(
    'SELECT * FROM cowork_agents WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows[0]) throw notFound('सहायक');
  return rows[0];
}

export async function deleteAgent(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_agents WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw notFound('सहायक');
}

/* ---------------- Skills ---------------- */

export async function listSkills(userId: string): Promise<CoworkSkillRow[]> {
  return q<CoworkSkillRow>(
    `SELECT s.id, s.user_id, s.name, s.description, s.instructions, s.source,
            COALESCE(p.enabled, s.enabled) AS enabled, s.created_at, s.updated_at
     FROM cowork_skills s
     LEFT JOIN cowork_skill_preferences p
       ON p.skill_id = s.id AND p.user_id = $1
     WHERE s.user_id = $1 OR s.user_id IS NULL
     ORDER BY (s.user_id IS NULL) DESC, s.created_at DESC`,
    [userId]
  );
}

export async function createSkill(
  userId: string,
  input: { name: string; description: string; instructions?: string }
): Promise<CoworkSkillRow> {
  const rows = await q<CoworkSkillRow>(
    `INSERT INTO cowork_skills (user_id, name, description, instructions, source, enabled)
     VALUES ($1, $2, $3, $4, 'ui', TRUE) RETURNING *`,
    [userId, input.name, input.description, input.instructions ?? null]
  );
  return rows[0];
}

async function ownedSkillOrThrow(userId: string, id: string): Promise<CoworkSkillRow> {
  const rows = await q<CoworkSkillRow>('SELECT * FROM cowork_skills WHERE id = $1', [id]);
  const row = rows[0];
  if (!row) throw notFound('कौशल');
  if (row.user_id !== userId) {
    throw new CoworkError(403, 'FORBIDDEN', 'सिस्टम कौशल को बदला नहीं जा सकता');
  }
  return row;
}

export async function updateSkill(
  userId: string,
  id: string,
  patch: { name?: string; description?: string; instructions?: string }
): Promise<CoworkSkillRow> {
  await ownedSkillOrThrow(userId, id);
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of ['name', 'description', 'instructions'] as const) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (!sets.length) return ownedSkillOrThrow(userId, id);
  sets.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);
  const rows = await q<CoworkSkillRow>(
    `UPDATE cowork_skills SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
    params
  );
  return rows[0];
}

export async function deleteSkill(userId: string, id: string): Promise<void> {
  await ownedSkillOrThrow(userId, id);
  await q('DELETE FROM cowork_skills WHERE id = $1', [id]);
}

export async function setSkillEnabled(
  userId: string,
  skillId: string,
  enabled: boolean
): Promise<CoworkSkillRow> {
  const rows = await q<CoworkSkillRow>('SELECT * FROM cowork_skills WHERE id = $1', [skillId]);
  const skill = rows[0];
  if (!skill) throw notFound('कौशल');
  if (skill.user_id === userId) {
    const updated = await q<CoworkSkillRow>(
      'UPDATE cowork_skills SET enabled = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *',
      [skillId, enabled]
    );
    return { ...updated[0], enabled };
  }
  await q(
    `INSERT INTO cowork_skill_preferences (user_id, skill_id, enabled, updated_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
     ON CONFLICT (user_id, skill_id)
     DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = CURRENT_TIMESTAMP`,
    [userId, skillId, enabled]
  );
  return { ...skill, enabled };
}

/* ---------------- Schedules ---------------- */

export async function listSchedules(userId: string): Promise<CoworkScheduleRow[]> {
  return q<CoworkScheduleRow>(
    'SELECT * FROM cowork_schedules WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
}

export async function createSchedule(
  userId: string,
  input: { name: string; prompt: string; cronExpr: string; enabled?: boolean }
): Promise<CoworkScheduleRow> {
  const rows = await q<CoworkScheduleRow>(
    `INSERT INTO cowork_schedules (user_id, name, prompt, cron_expr, enabled)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [userId, input.name, input.prompt, input.cronExpr, input.enabled ?? true]
  );
  return rows[0];
}

export async function getSchedule(userId: string, id: string): Promise<CoworkScheduleRow> {
  const rows = await q<CoworkScheduleRow>(
    'SELECT * FROM cowork_schedules WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows[0]) throw notFound('निर्धारित कार्य');
  return rows[0];
}

export async function updateSchedule(
  userId: string,
  id: string,
  patch: { name?: string; prompt?: string; cronExpr?: string; enabled?: boolean }
): Promise<CoworkScheduleRow> {
  await getSchedule(userId, id);
  const map: Record<string, string> = {
    name: 'name',
    prompt: 'prompt',
    cronExpr: 'cron_expr',
    enabled: 'enabled',
  };
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of Object.keys(map) as Array<keyof typeof patch>) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${map[key]} = $${params.length}`);
    }
  }
  if (!sets.length) return getSchedule(userId, id);
  sets.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id, userId);
  const rows = await q<CoworkScheduleRow>(
    `UPDATE cowork_schedules SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND user_id = $${params.length} RETURNING *`,
    params
  );
  return rows[0];
}

export async function deleteSchedule(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_schedules WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw notFound('निर्धारित कार्य');
}

export async function markScheduleRun(userId: string, id: string): Promise<void> {
  await q(
    'UPDATE cowork_schedules SET last_run_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
}

/* ---------------- Knowledge bases ---------------- */

export interface CoworkKbWithDocs extends CoworkKbRow {
  documents: CoworkKbDocumentRow[];
}

export async function listKnowledgeBases(userId: string): Promise<CoworkKbWithDocs[]> {
  const kbs = await q<CoworkKbRow>(
    'SELECT * FROM cowork_knowledge_bases WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  if (!kbs.length) return [];
  const docs = await q<CoworkKbDocumentRow>(
    'SELECT * FROM cowork_kb_documents WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return kbs.map((kb) => ({ ...kb, documents: docs.filter((d) => d.kb_id === kb.id) }));
}

export async function createKnowledgeBase(
  userId: string,
  name: string
): Promise<CoworkKbWithDocs> {
  const rows = await q<CoworkKbRow>(
    'INSERT INTO cowork_knowledge_bases (user_id, name) VALUES ($1, $2) RETURNING *',
    [userId, name]
  );
  return { ...rows[0], documents: [] };
}

export async function deleteKnowledgeBase(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_knowledge_bases WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw notFound('ज्ञान आधार');
}

export async function addKbDocument(
  userId: string,
  kbId: string,
  input: { title: string; body: string }
): Promise<CoworkKbDocumentRow> {
  const kb = await q<{ id: string }>(
    'SELECT id FROM cowork_knowledge_bases WHERE id = $1 AND user_id = $2',
    [kbId, userId]
  );
  if (!kb.length) throw notFound('ज्ञान आधार');
  const rows = await q<CoworkKbDocumentRow>(
    'INSERT INTO cowork_kb_documents (kb_id, user_id, title, body) VALUES ($1, $2, $3, $4) RETURNING *',
    [kbId, userId, input.title, input.body]
  );
  return rows[0];
}

export async function deleteKbDocument(
  userId: string,
  kbId: string,
  docId: string
): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_kb_documents WHERE id = $1 AND kb_id = $2 AND user_id = $3 RETURNING id',
    [docId, kbId, userId]
  );
  if (!rows.length) throw notFound('दस्तावेज़');
}

/* ---------------- Conversations ---------------- */

export async function createConversation(
  userId: string,
  agentId?: string | null
): Promise<CoworkConversationRow> {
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
  if (!rows[0]) throw notFound('वार्तालाप');
  return rows[0];
}

export async function deleteConversation(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_conversations WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw notFound('वार्तालाप');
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

async function setThreadId(userId: string, conversationId: string, threadId: string | null) {
  await q(
    'UPDATE cowork_conversations SET langgraph_thread_id = $3 WHERE id = $1 AND user_id = $2',
    [conversationId, userId, threadId]
  );
}

/* ---------------- LangGraph client ---------------- */

function langgraphUrl(): string {
  return (process.env.COWORK_LANGGRAPH_URL || '').replace(/\/+$/, '');
}

async function lgFetch(path: string, init: RequestInit = {}, timeoutMs = 120000): Promise<Response> {
  const base = langgraphUrl();
  if (!base) {
    throw new CoworkError(503, 'AGENT_NOT_CONFIGURED', 'एजेंट सेवा अभी जुड़ी नहीं है (COWORK_LANGGRAPH_URL सेट करें)');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${base}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new CoworkError(502, 'AGENT_UNAVAILABLE', 'एजेंट सेवा उपलब्ध नहीं है');
  } finally {
    clearTimeout(timer);
  }
}

export async function langgraphStatus(): Promise<{ configured: boolean; reachable: boolean; graphs: string[] }> {
  const graphs = [...VALID_GRAPHS];
  if (!langgraphUrl()) return { configured: false, reachable: false, graphs };
  try {
    const res = await lgFetch('/ok', {}, 3000);
    return { configured: true, reachable: res.ok, graphs };
  } catch {
    return { configured: true, reachable: false, graphs };
  }
}

const assistantCache = new Map<string, string>();

async function ensureAssistant(graphId: string): Promise<string> {
  const cached = assistantCache.get(graphId);
  if (cached) return cached;
  const res = await lgFetch('/assistants/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ graph_id: graphId, limit: 1 }),
  });
  if (!res.ok) {
    throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', `एजेंट सेवा से उत्तर नहीं मिला (HTTP ${res.status})`);
  }
  const data = (await res.json().catch(() => null)) as unknown;
  const first = Array.isArray(data)
    ? (data[0] as { assistant_id?: string } | undefined)
    : (data as { assistants?: Array<{ assistant_id?: string }> } | null)?.assistants?.[0];
  if (!first?.assistant_id) {
    throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', `ग्राफ़ ${graphId} एजेंट सेवा पर नहीं मिला`);
  }
  assistantCache.set(graphId, first.assistant_id);
  return first.assistant_id;
}

export type ChatContent =
  | string
  | Array<Record<string, unknown>>;

async function ensureThreadId(conversation: CoworkConversationRow): Promise<string> {
  if (conversation.langgraph_thread_id) return conversation.langgraph_thread_id;
  const res = await lgFetch('/threads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) {
    throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', `वार्तालाप शुरू नहीं हो पाया (HTTP ${res.status})`);
  }
  const created = (await res.json().catch(() => null)) as { thread_id?: string } | null;
  if (!created?.thread_id) {
    throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'वार्तालाप शुरू नहीं हो पाया');
  }
  await setThreadId(conversation.user_id, conversation.id, created.thread_id);
  conversation.langgraph_thread_id = created.thread_id;
  return created.thread_id;
}

export async function sendConversationMessage(
  conversation: CoworkConversationRow,
  content: ChatContent
): Promise<string> {
  let threadId = conversation.langgraph_thread_id;
  for (let attempt = 0; attempt < 2; attempt++) {
    const assistantId = await ensureAssistant(conversation.graph_id);
    if (!threadId) threadId = await ensureThreadId(conversation);
    const res = await lgFetch(`/threads/${threadId}/runs/wait`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assistant_id: assistantId,
        input: { messages: [{ role: 'user', content }] },
      }),
    });
    if (res.status === 404 && attempt === 0) {
      // Thread vanished (service restart) — recreate once and retry.
      threadId = null;
      conversation.langgraph_thread_id = null;
      await setThreadId(conversation.user_id, conversation.id, null);
      continue;
    }
    if (!res.ok) {
      throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', `एजेंट सेवा से उत्तर नहीं मिला (HTTP ${res.status})`);
    }
    const result = (await res.json().catch(() => null)) as { messages?: unknown[] } | null;
    const text = extractReplyText(result?.messages ?? []);
    if (!text) {
      throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट का उत्तर खाली आया');
    }
    return text;
  }
  throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट सेवा से उत्तर नहीं मिला');
}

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

/**
 * Streams a run via LangGraph `runs/stream` (messages mode). Upstream
 * chunks carry cumulative text per message id, so deltas are derived by
 * prefix-diff. Yields {type:'delta'} events then a final {type:'done'}.
 */
export async function* streamConversationMessage(
  conversation: CoworkConversationRow,
  content: ChatContent
): AsyncGenerator<CoworkStreamEvent> {
  const assistantId = await ensureAssistant(conversation.graph_id);
  for (let attempt = 0; attempt < 2; attempt++) {
    const threadId = await ensureThreadId(conversation);
    const res = await lgFetch(
      `/threads/${threadId}/runs/stream`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          assistant_id: assistantId,
          input: { messages: [{ role: 'user', content }] },
          stream_mode: ['messages'],
        }),
      },
      300000
    );
    if (res.status === 404 && attempt === 0) {
      conversation.langgraph_thread_id = null;
      await setThreadId(conversation.user_id, conversation.id, null);
      continue;
    }
    if (!res.ok || !res.body) {
      throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', `एजेंट सेवा से उत्तर नहीं मिला (HTTP ${res.status})`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const lastById = new Map<string, string>();
    let finalReply = '';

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

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx = buffer.indexOf('\n\n');
      while (idx >= 0) {
        const block = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        yield* drainLines(block);
        idx = buffer.indexOf('\n\n');
      }
    }
    if (buffer.trim()) yield* drainLines(buffer);
    if (!finalReply) {
      throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट का उत्तर खाली आया');
    }
    yield { type: 'done', reply: finalReply };
    return;
  }
  throw new CoworkError(502, 'AGENT_UPSTREAM_ERROR', 'एजेंट सेवा से उत्तर नहीं मिला');
}

/* Skills export for the python sync script (internal-token guarded). */
export interface ExportableSkill {
  id: string;
  name: string;
  description: string;
  instructions: string | null;
  enabled: boolean;
  source: string;
}

export async function listExportableSkills(): Promise<ExportableSkill[]> {
  return q<ExportableSkill>(
    `SELECT id, name, description, instructions, enabled, source
     FROM cowork_skills WHERE user_id IS NOT NULL ORDER BY created_at ASC`
  );
}

export async function fetchThreadMessages(
  conversation: CoworkConversationRow
): Promise<unknown[]> {
  if (!conversation.langgraph_thread_id) return [];
  const res = await lgFetch(`/threads/${conversation.langgraph_thread_id}/state`, {}, 15000);
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as
    | { values?: { messages?: unknown[] }; messages?: unknown[] }
    | null;
  return data?.values?.messages ?? data?.messages ?? [];
}
