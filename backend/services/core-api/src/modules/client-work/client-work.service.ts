/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work DB service: per-client projects (org-scoped), GitHub
 * connections, process timeline events, and scrape-job records.
 * Outbound integrations (scraper dispatch, GitHub OAuth state) live in
 * client-work.integrations.ts. Every query here is org-scoped or
 * superadmin-only; routes enforce which of the two applies.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';

export const PROJECT_STATUSES = [
  'intake', 'scraping', 'design', 'development', 'review', 'live', 'paused', 'archived',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface CreateProjectInput {
  orgId: string;
  clientName: string;
  clientEmail?: string | null;
  websiteUrl?: string | null;
  githubRepo?: string | null;
  notes?: string | null;
  createdBy: string;
}

const PUBLIC_PROJECT_COLS =
  'id, org_id, client_name, client_email, website_url, github_repo, status, notes, created_by, created_at, updated_at';

export async function listProjects(orgId?: string, status?: string) {
  const { rows } = orgId
    ? await db.query(
        `SELECT ${PUBLIC_PROJECT_COLS} FROM client_projects WHERE org_id = $1 ${status ? 'AND status = $2' : ''} ORDER BY created_at DESC`,
        status ? [orgId, status] : [orgId]
      )
    : await db.query(
        `SELECT ${PUBLIC_PROJECT_COLS} FROM client_projects ${status ? 'WHERE status = $1' : ''} ORDER BY created_at DESC`,
        status ? [status] : []
      );
  return rows;
}

export async function getProject(id: string, orgId?: string) {
  const { rows } = orgId
    ? await db.query(`SELECT ${PUBLIC_PROJECT_COLS} FROM client_projects WHERE id = $1 AND org_id = $2`, [id, orgId])
    : await db.query(`SELECT ${PUBLIC_PROJECT_COLS} FROM client_projects WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function addEvent(input: {
  orgId: string;
  projectId: string;
  eventType?: string;
  title: string;
  detail?: string | null;
  actorUserId?: string | null;
}) {
  const { rows } = await db.query(
    `INSERT INTO client_project_events (org_id, project_id, event_type, title, detail, actor_user_id)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [input.orgId, input.projectId, input.eventType ?? 'note', input.title, input.detail ?? null, input.actorUserId ?? null]
  );
  return rows[0];
}

export async function createProject(input: CreateProjectInput) {
  const { rows } = await db.query(
    `INSERT INTO client_projects (org_id, client_name, client_email, website_url, github_repo, notes, created_by, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'intake') RETURNING ${PUBLIC_PROJECT_COLS}`,
    [
      input.orgId, input.clientName, input.clientEmail ?? null, input.websiteUrl ?? null,
      input.githubRepo ?? null, input.notes ?? null, input.createdBy,
    ]
  );
  const project = rows[0];
  await addEvent({
    orgId: input.orgId, projectId: project.id, eventType: 'intake',
    title: 'Project received', detail: input.websiteUrl ?? null, actorUserId: input.createdBy,
  });
  return project;
}

export async function updateProject(
  id: string,
  patch: Partial<Record<'status' | 'client_name' | 'website_url' | 'github_repo' | 'notes', string | null>>,
  orgId?: string
) {
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [col, val] of Object.entries(patch)) {
    if (val === undefined) continue;
    params.push(val);
    sets.push(`${col} = $${params.length}`);
  }
  if (sets.length === 0) return getProject(id, orgId);
  params.push(id);
  const idIdx = params.length;
  let orgClause = '';
  if (orgId) {
    params.push(orgId);
    orgClause = ` AND org_id = $${params.length}`;
  }
  const { rows } = await db.query(
    `UPDATE client_projects SET ${sets.join(', ')}, updated_at = CURRENT_TIMESTAMP
     WHERE id = $${idIdx}${orgClause} RETURNING ${PUBLIC_PROJECT_COLS}`,
    params
  );
  return rows[0] ?? null;
}

export async function listEvents(projectId: string, orgId?: string, limit = 100) {
  const { rows } = orgId
    ? await db.query(
        'SELECT * FROM client_project_events WHERE project_id = $1 AND org_id = $2 ORDER BY created_at DESC LIMIT $3',
        [projectId, orgId, limit]
      )
    : await db.query(
        'SELECT * FROM client_project_events WHERE project_id = $1 ORDER BY created_at DESC LIMIT $2',
        [projectId, limit]
      );
  return rows;
}

export interface GithubConnectionInput {
  orgId: string;
  projectId?: string | null;
  githubLogin: string;
  repoFullName?: string | null;
  accessToken?: string | null; // plaintext; encrypted before storage
  scopes?: string | null;
  status: 'manual' | 'connected';
}

export async function upsertGithubConnection(input: GithubConnectionInput) {
  const { rows: existing } = await db.query(
    'SELECT id FROM client_github_connections WHERE org_id = $1 AND github_login = $2',
    [input.orgId, input.githubLogin]
  );
  const tokenEnc = input.accessToken ? CryptoEngine.encryptAes256Gcm(input.accessToken) : null;
  if (existing[0]) {
    const { rows } = await db.query(
      `UPDATE client_github_connections
       SET project_id = COALESCE($3, project_id), repo_full_name = COALESCE($4, repo_full_name),
           access_token_encrypted = COALESCE($5, access_token_encrypted), scopes = COALESCE($6, scopes),
           status = $7, last_sync_at = CURRENT_TIMESTAMP
       WHERE id = $8 RETURNING id, org_id, project_id, github_login, repo_full_name, scopes, status, connected_at, last_sync_at`,
      [input.orgId, input.githubLogin, input.projectId ?? null, input.repoFullName ?? null, tokenEnc, input.scopes ?? null, input.status, existing[0].id]
    );
    return rows[0];
  }
  const { rows } = await db.query(
    `INSERT INTO client_github_connections
       (org_id, project_id, github_login, repo_full_name, access_token_encrypted, scopes, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, org_id, project_id, github_login, repo_full_name, scopes, status, connected_at, last_sync_at`,
    [input.orgId, input.projectId ?? null, input.githubLogin, input.repoFullName ?? null, tokenEnc, input.scopes ?? null, input.status]
  );
  return rows[0];
}

export async function listGithubConnections(projectId: string, orgId: string) {
  const { rows } = await db.query(
    `SELECT id, org_id, project_id, github_login, repo_full_name, scopes, status, connected_at, last_sync_at
     FROM client_github_connections WHERE org_id = $1 AND project_id = $2 ORDER BY connected_at DESC`,
    [orgId, projectId]
  );
  // Defense in depth: never hand a stored token to any caller, even if a
  // future query widens the projection (the mock store ignores projections).
  return rows.map(({ access_token_encrypted: _hidden, ...rest }: any) => rest);
}

export async function createScrapeJob(input: {
  orgId: string; projectId: string; targetUrl: string; createdBy: string;
}) {
  const { rows } = await db.query(
    `INSERT INTO scrape_jobs (org_id, project_id, target_url, created_by, status)
     VALUES ($1, $2, $3, $4, 'queued') RETURNING *`,
    [input.orgId, input.projectId, input.targetUrl, input.createdBy]
  );
  return rows[0];
}

export async function listScrapeJobs(projectId: string, orgId: string) {
  const { rows } = await db.query(
    'SELECT * FROM scrape_jobs WHERE project_id = $1 AND org_id = $2 ORDER BY created_at DESC LIMIT 50',
    [projectId, orgId]
  );
  return rows;
}
