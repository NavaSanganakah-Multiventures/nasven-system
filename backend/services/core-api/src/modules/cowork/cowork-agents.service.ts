/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork agents service — starter-agent seeding, CRUD, skill validation.
 * Conversations live in cowork.service.ts; skills in cowork-skills.service.ts.
 */

import { db } from '../../core/db/pool';
import { listSkills } from './cowork-skills.service';
import { CoworkAgentRow, CoworkError, VALID_GRAPHS } from './cowork.types';
import { getAgent, graphForSkills } from './cowork.service';
import { recordUsage } from './cowork-usage.service';

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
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
    const skills =
      def.systemSkillName && byName.has(def.systemSkillName)
        ? [byName.get(def.systemSkillName) as string]
        : [];
    const rows = await q<CoworkAgentRow>(
      `INSERT INTO cowork_agents (user_id, name, description, skills, graph_id, source)
       VALUES ($1, $2, $3, $4::jsonb, $5, 'system')
       ON CONFLICT (user_id, name) WHERE source = 'system' DO NOTHING RETURNING *`,
      [userId, def.name, def.description, JSON.stringify(skills), graphForSkills(skills)]
    );
    if (rows[0]) inserted.push(rows[0]);
  }
  if (inserted.length === AGENT_DEFAULTS.length) return inserted;
  // Lost a seeding race (or defaults pre-existed): return the full set.
  return q<CoworkAgentRow>(
    'SELECT * FROM cowork_agents WHERE user_id = $1 ORDER BY created_at ASC',
    [userId]
  );
}

const MAX_AGENTS_PER_USER = 20;

async function validateAgentSkills(userId: string, skills: string[]): Promise<string[]> {
  const deduped = [...new Set(skills)];
  if (deduped.length > 20) {
    throw new CoworkError(400, 'INVALID_INPUT', 'कौशल संख्या अधिकतम 20 हो सकती है');
  }
  if (!deduped.length) return deduped;
  const accessible = new Set(
    (await listSkills(userId)).filter((s) => s.enabled).map((s) => s.id)
  );
  if (deduped.some((id) => !accessible.has(id))) {
    throw new CoworkError(400, 'INVALID_INPUT', 'कुछ कौशल उपलब्ध नहीं हैं या बंद हैं');
  }
  return deduped;
}

export async function createAgent(
  userId: string,
  input: { name: string; description: string; skills: string[]; graphId?: string }
): Promise<CoworkAgentRow> {
  const count = await q<{ c: number }>(
    'SELECT COUNT(*)::int AS c FROM cowork_agents WHERE user_id = $1',
    [userId]
  );
  if ((count[0]?.c ?? 0) >= MAX_AGENTS_PER_USER) {
    throw new CoworkError(409, 'LIMIT_EXCEEDED', `सहायक सीमा पूर्ण है (अधिकतम ${MAX_AGENTS_PER_USER})`);
  }
  const skills = await validateAgentSkills(userId, input.skills);
  const graphId =
    input.graphId && (VALID_GRAPHS as readonly string[]).includes(input.graphId)
      ? input.graphId
      : graphForSkills(skills);
  const rows = await q<CoworkAgentRow>(
    `INSERT INTO cowork_agents (user_id, name, description, skills, graph_id, source)
     VALUES ($1, $2, $3, $4::jsonb, $5, 'ui') RETURNING *`,
    [userId, input.name, input.description, JSON.stringify(skills), graphId]
  );
  await recordUsage({ userId, eventType: 'agent_created', agentId: rows[0].id, graphId });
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
  const push = (col: string, val: unknown, cast = '') => {
    params.push(val);
    sets.push(`${col} = $${params.length}${cast}`);
  };
  if (patch.name !== undefined) push('name', patch.name);
  if (patch.description !== undefined) push('description', patch.description);
  if (patch.skills !== undefined) {
    push('skills', JSON.stringify(await validateAgentSkills(userId, patch.skills)), '::jsonb');
  }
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
  if (!rows[0]) throw new CoworkError(404, 'NOT_FOUND', 'सहायक नहीं मिला');
  return rows[0];
}

export async function deleteAgent(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_agents WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'सहायक नहीं मिला');
}
