/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork GitHub Actions reads + approval-gated workflow dispatches.
 * Reads (workflows/runs) are ungated; dispatching a workflow is a WRITE
 * and only runs through cowork-approvals (user Allow/Deny), never directly
 * from chat. Requires the `workflow` OAuth scope (re-consent if missing).
 */

import { CoworkError } from './cowork.types';
import { getMoreAccessToken } from './cowork-more-connectors';

const GH_API = 'https://api.github.com';
const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9_.\-/]{0,127}$/;

export interface GithubRepoTarget {
  owner: string;
  repo: string;
}

export interface GithubWorkflowSummary {
  id: string;
  name: string;
  path: string;
  state: string;
}

export interface GithubRunSummary {
  id: string;
  name: string;
  status: string;
  conclusion: string | null;
  event: string;
  branch: string;
  createdAt: string;
  url: string;
}

export interface GithubDispatchPayload {
  owner: string;
  repo: string;
  workflowId: string;
  ref: string;
}

/** Parses "owner/repo" or a github.com URL into a validated target. */
export function parseGithubRepoTarget(input: string): GithubRepoTarget {
  const raw = (input || '').trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  const match = raw.match(/^([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  const owner = match?.[1] ?? '';
  const repo = (match?.[2] ?? '').replace(/\.git$/, '');
  if (!match || !OWNER_RE.test(owner) || !REPO_RE.test(repo) || repo === '.' || repo === '..') {
    throw new CoworkError(400, 'INVALID_INPUT', 'repository owner/repo प्रारूप में दीजिए (जैसे owner/repo)');
  }
  return { owner, repo };
}

function recordList(data: unknown, key: string): Array<Record<string, unknown>> {
  if (!data || typeof data !== 'object') return [];
  const list = (data as Record<string, unknown>)[key];
  return Array.isArray(list) ? (list as Array<Record<string, unknown>>) : [];
}

export function mapGithubWorkflows(data: unknown): GithubWorkflowSummary[] {
  return recordList(data, 'workflows')
    .map((w) => ({
      id: String(w.id ?? ''),
      name: String(w.name ?? ''),
      path: String(w.path ?? ''),
      state: String(w.state ?? ''),
    }))
    .filter((w) => w.id && w.name)
    .slice(0, 50);
}

export function mapGithubRuns(data: unknown): GithubRunSummary[] {
  return recordList(data, 'workflow_runs')
    .map((r) => ({
      id: String(r.id ?? ''),
      name: String(r.name ?? r.workflow_id ?? 'run'),
      status: String(r.status ?? ''),
      conclusion: typeof r.conclusion === 'string' ? r.conclusion : null,
      event: String(r.event ?? ''),
      branch: String(r.head_branch ?? ''),
      createdAt: String(r.created_at ?? ''),
      url: String(r.html_url ?? ''),
    }))
    .filter((r) => r.id)
    .slice(0, 10);
}

function githubErrorDetail(data: unknown): string {
  if (data && typeof data === 'object') {
    const msg = (data as Record<string, unknown>).message;
    if (typeof msg === 'string' && msg.trim()) return msg.trim().slice(0, 240);
  }
  return '';
}

async function githubFetch(userId: string, path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getMoreAccessToken(userId, 'github');
  let res: Response;
  try {
    res = await fetch(`${GH_API}${path}`, {
      redirect: 'error',
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', 'GitHub से संपर्क नहीं हो पाया');
  }
  return res;
}

async function githubJson(userId: string, path: string): Promise<unknown> {
  const res = await githubFetch(userId, path);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new CoworkError(
      502,
      'CONNECTOR_UPSTREAM_ERROR',
      `GitHub ने अनुरोध अस्वीकार किया: ${githubErrorDetail(data) || `HTTP ${res.status}`}`
    );
  }
  return data;
}

export async function listGithubWorkflows(
  userId: string,
  owner: string,
  repo: string
): Promise<GithubWorkflowSummary[]> {
  const data = await githubJson(
    userId,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows?per_page=50`
  );
  return mapGithubWorkflows(data);
}

export async function listGithubWorkflowRuns(
  userId: string,
  owner: string,
  repo: string,
  workflowId?: string
): Promise<GithubRunSummary[]> {
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions`;
  const path = workflowId
    ? `${base}/workflows/${encodeURIComponent(workflowId)}/runs?per_page=10`
    : `${base}/runs?per_page=10`;
  return mapGithubRuns(await githubJson(userId, path));
}

/** Pure validation for a dispatch payload (used by the approvals gate). */
export function validateGithubDispatchPayload(payload: unknown): GithubDispatchPayload {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'workflow विवरण आवश्यक है');
  }
  const p = payload as Record<string, unknown>;
  const owner = typeof p.owner === 'string' ? p.owner.trim() : '';
  const repo = typeof p.repo === 'string' ? p.repo.trim().replace(/\.git$/, '') : '';
  if (!OWNER_RE.test(owner) || !REPO_RE.test(repo) || repo === '.' || repo === '..') {
    throw new CoworkError(400, 'INVALID_INPUT', 'repository owner/repo अमान्य है');
  }
  const workflowId = typeof p.workflowId === 'string' ? p.workflowId.trim() : '';
  const workflowOk =
    /^\d+$/.test(workflowId) ||
    (/^[A-Za-z0-9_.\-/]+\.(yml|yaml)$/.test(workflowId) && !workflowId.split('/').includes('..'));
  if (!workflowOk) {
    throw new CoworkError(400, 'INVALID_INPUT', 'workflow आईडी/फ़ाइल अमान्य है');
  }
  const ref = typeof p.ref === 'string' && p.ref.trim() ? p.ref.trim() : 'main';
  if (!REF_RE.test(ref) || ref.includes('..')) {
    throw new CoworkError(400, 'INVALID_INPUT', 'ref (ब्रांच) अमान्य है');
  }
  return { owner, repo, workflowId, ref };
}

export async function dispatchGithubWorkflow(userId: string, payload: GithubDispatchPayload): Promise<void> {
  const { owner, repo, workflowId, ref } = validateGithubDispatchPayload(payload);
  const res = await githubFetch(
    userId,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflowId)}/dispatches`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref }),
    }
  );
  if (res.status !== 204 && !res.ok) {
    const data = await res.json().catch(() => null);
    throw new CoworkError(
      502,
      'CONNECTOR_UPSTREAM_ERROR',
      `GitHub workflow नहीं चला सका: ${githubErrorDetail(data) || `HTTP ${res.status}`}`
    );
  }
}
