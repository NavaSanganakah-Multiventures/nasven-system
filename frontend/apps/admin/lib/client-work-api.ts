/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Admin — Client-work API (projects, GitHub connections, scrape jobs).
 * Relative base: admin next.config rewrites /api/v1/* to the core API origin.
 */

import { adminFetch } from '@/lib/admin-api';

const BASE_URL = '/api/v1/client-work';

export interface ClientProject {
  id: string;
  org_id: string;
  client_name: string;
  client_email?: string | null;
  website_url?: string | null;
  github_repo?: string | null;
  status: string;
  notes?: string | null;
  created_at?: string;
}

export interface ClientProjectEvent {
  id: string;
  event_type: string;
  title: string;
  detail?: string | null;
  created_at?: string;
}

export interface ClientGithubConnection {
  id: string;
  github_login: string;
  repo_full_name?: string | null;
  scopes?: string | null;
  status: string;
  connected_at?: string;
  last_sync_at?: string | null;
}

export interface ScrapeJob {
  id: string;
  target_url: string;
  status: string;
  result_summary?: Record<string, unknown> | null;
  error?: string | null;
  created_at?: string;
}

export interface ClientProjectDetail {
  project: ClientProject;
  events: ClientProjectEvent[];
  githubConnections: ClientGithubConnection[];
  scrapeJobs: ScrapeJob[];
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  error?: { code?: string; message?: string } | string;
}

async function callAdmin<T>(path: string, _token: string, init?: RequestInit): Promise<Envelope<T>> {
  // Go through adminFetch so the shared token-refresh path applies (the
  // token prop is kept for call-site compatibility; adminFetch reads the
  // stored admin token itself and refreshes on 401).
  const res = await adminFetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  return res.json().catch(() => ({ success: false, error: { message: `HTTP ${res.status}` } })) as Promise<Envelope<T>>;
}

export const clientWorkAdminApi = {
  listProjects: (token: string) =>
    callAdmin<{ projects: ClientProject[] }>('/admin/projects', token),
  createProject: (token: string, body: Record<string, unknown>) =>
    callAdmin<{ project: ClientProject }>('/admin/projects', token, { method: 'POST', body: JSON.stringify(body) }),
  getProject: (token: string, id: string) =>
    callAdmin<ClientProjectDetail>(`/admin/projects/${id}`, token),
  patchProject: (token: string, id: string, body: Record<string, unknown>) =>
    callAdmin<{ project: ClientProject }>(`/admin/projects/${id}`, token, { method: 'PATCH', body: JSON.stringify(body) }),
  addEvent: (token: string, id: string, body: { title: string; detail?: string }) =>
    callAdmin<{ event: ClientProjectEvent }>(`/admin/projects/${id}/events`, token, { method: 'POST', body: JSON.stringify(body) }),
  recordGithub: (token: string, id: string, body: { githubLogin: string; repoFullName?: string }) =>
    callAdmin(`/admin/projects/${id}/github`, token, { method: 'POST', body: JSON.stringify(body) }),
  createScrapeJob: (token: string, id: string, targetUrl?: string) =>
    callAdmin(`/admin/projects/${id}/scrape-jobs`, token, { method: 'POST', body: JSON.stringify({ targetUrl }) }),
};
