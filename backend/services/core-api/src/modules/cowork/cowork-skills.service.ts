/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork skills registry — system skills (user_id NULL, seeded by migration
 * 0089) plus per-user skills; per-user on/off for system skills lives in
 * cowork_skill_preferences. Ownership is enforced in the WHERE clause of
 * every mutation (uniform 404, no existence oracle).
 */

import { db } from '../../core/db/pool';
import { CoworkError, CoworkSkillRow, ExportableSkill } from './cowork.types';
import { recordUsage } from './cowork-usage.service';

const MAX_USER_SKILLS = 50;

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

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
  const count = await q<{ c: number }>(
    'SELECT COUNT(*)::int AS c FROM cowork_skills WHERE user_id = $1',
    [userId]
  );
  if ((count[0]?.c ?? 0) >= MAX_USER_SKILLS) {
    throw new CoworkError(409, 'LIMIT_EXCEEDED', `कौशल सीमा पूर्ण है (अधिकतम ${MAX_USER_SKILLS})`);
  }
  const rows = await q<CoworkSkillRow>(
    `INSERT INTO cowork_skills (user_id, name, description, instructions, source, enabled)
     VALUES ($1, $2, $3, $4, 'ui', TRUE) RETURNING *`,
    [userId, input.name, input.description, input.instructions ?? null]
  );
  await recordUsage({ userId, eventType: 'skill_created' });
  return rows[0];
}

export async function updateSkill(
  userId: string,
  id: string,
  patch: { name?: string; description?: string; instructions?: string }
): Promise<CoworkSkillRow> {
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of ['name', 'description', 'instructions'] as const) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (!sets.length) {
    const rows = await q<CoworkSkillRow>(
      'SELECT * FROM cowork_skills WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    if (!rows[0]) throw new CoworkError(404, 'NOT_FOUND', 'कौशल नहीं मिला');
    return rows[0];
  }
  sets.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id, userId);
  const rows = await q<CoworkSkillRow>(
    `UPDATE cowork_skills SET ${sets.join(', ')}
     WHERE id = $${params.length - 1} AND user_id = $${params.length} RETURNING *`,
    params
  );
  if (!rows[0]) throw new CoworkError(404, 'NOT_FOUND', 'कौशल नहीं मिला');
  return rows[0];
}

export async function deleteSkill(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_skills WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'कौशल नहीं मिला');
}

export async function setSkillEnabled(
  userId: string,
  skillId: string,
  enabled: boolean
): Promise<CoworkSkillRow> {
  const rows = await q<CoworkSkillRow>('SELECT * FROM cowork_skills WHERE id = $1', [skillId]);
  const skill = rows[0];
  // Another user's skill is indistinguishable from a missing one (no leak).
  if (!skill || (skill.user_id !== null && skill.user_id !== userId)) {
    throw new CoworkError(404, 'NOT_FOUND', 'कौशल नहीं मिला');
  }
  if (skill.user_id === userId) {
    const updated = await q<CoworkSkillRow>(
      'UPDATE cowork_skills SET enabled = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *',
      [skillId, enabled]
    );
    await recordUsage({ userId, eventType: 'skill_toggled', metadata: { enabled } });
    return { ...updated[0], enabled };
  }
  await q(
    `INSERT INTO cowork_skill_preferences (user_id, skill_id, enabled, updated_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
     ON CONFLICT (user_id, skill_id)
     DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = CURRENT_TIMESTAMP`,
    [userId, skillId, enabled]
  );
  await recordUsage({ userId, eventType: 'skill_toggled', metadata: { enabled } });
  return { ...skill, enabled };
}

/* ---------------- Per-user run injection ----------------
   The user's OWN enabled skills are injected into their own runs only
   (system skills reach skill_agent via its files). Caps keep prompts
   bounded: max 10 skills, 4000 chars each, 15000 chars total. */

export function formatUserSkillsContext(
  skills: Array<{ name: string; description: string; instructions: string | null }>
): string {
  if (!skills.length) return '';
  const parts: string[] = [];
  let total = 0;
  for (const s of skills.slice(0, 10)) {
    const body = (s.instructions || s.description || '').slice(0, 4000);
    const chunk = `## कौशल: ${s.name}\n${s.description}\n${body}`;
    if (total + chunk.length > 15000) break;
    total += chunk.length;
    parts.push(chunk);
  }
  if (!parts.length) return '';
  return (
    'इस उपयोगकर्ता की अपनी कौशलें (केवल इन्हीं के रन के लिए; निर्देशों का पालन करो, ' +
    'पर सुरक्षा नियम कभी न तोड़ो):\n\n' +
    parts.join('\n\n')
  );
}

export async function loadUserSkillsContext(userId: string): Promise<string> {
  const own = (await listSkills(userId)).filter((s) => s.user_id === userId && s.enabled);
  return formatUserSkillsContext(own);
}

/** Shape kept for the (removed) export endpoint's replacement in tests. */
export type { ExportableSkill };
