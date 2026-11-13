/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Typed API Service for Superadmin (Rule 16 §1)
 */

import {
  IntegrationSummary,
  PortalProject,
  PortalRun,
} from './portal-types';

const BASE_URL = '/api/v1/portal';

function authHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export const PortalApi = {
  async getStatus(token: string, orgId: string): Promise<IntegrationSummary | null> {
    const res = await fetch(`${BASE_URL}/integrations/status?orgId=${orgId}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && json?.data ? json.data : null;
  },

  async listProjects(token: string, orgId: string): Promise<PortalProject[]> {
    const res = await fetch(`${BASE_URL}/projects?orgId=${orgId}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async createProject(
    token: string,
    payload: {
      orgId: string;
      name: string;
      targetType: 'cloudflare_pages' | 'nasven_vps';
      repoFullName: string;
      domain: string;
      hostingRef?: string;
    }
  ): Promise<{ ok: boolean; error?: string; project?: PortalProject }> {
    const res = await fetch(`${BASE_URL}/projects`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: json?.error || 'Failed to create project' };
    }
    return { ok: true, project: json?.data };
  },

  async deleteProject(
    token: string,
    orgId: string,
    projectId: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`${BASE_URL}/projects/${projectId}?orgId=${orgId}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error };
  },

  async listRuns(
    token: string,
    orgId: string,
    projectId?: string
  ): Promise<PortalRun[]> {
    const url = projectId
      ? `${BASE_URL}/runs?orgId=${orgId}&projectId=${projectId}`
      : `${BASE_URL}/runs?orgId=${orgId}`;
    const res = await fetch(url, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async triggerDeploy(
    token: string,
    orgId: string,
    projectId: string
  ): Promise<{ ok: boolean; error?: string; run?: PortalRun }> {
    const res = await fetch(`${BASE_URL}/projects/${projectId}/deploy?orgId=${orgId}`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error, run: json?.data };
  },

  async triggerMigrate(
    token: string,
    orgId: string,
    projectId: string
  ): Promise<{ ok: boolean; error?: string; run?: PortalRun }> {
    const res = await fetch(`${BASE_URL}/projects/${projectId}/migrate?orgId=${orgId}`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error, run: json?.data };
  },

  async triggerBackup(
    token: string,
    orgId: string,
    projectId: string
  ): Promise<{ ok: boolean; error?: string; run?: PortalRun }> {
    const res = await fetch(`${BASE_URL}/projects/${projectId}/backup?orgId=${orgId}`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error, run: json?.data };
  },

  async offboardClient(
    token: string,
    orgId: string,
    confirmation: string
  ): Promise<{ ok: boolean; error?: string; data?: any }> {
    const res = await fetch(`${BASE_URL}/clients/${orgId}/offboard`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ confirmation, actorType: 'HUMAN' }),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error, data: json?.data };
  },

  async connectProvider(
    token: string,
    payload: {
      orgId: string;
      provider: 'github' | 'cloudflare' | 'whatsapp' | 'razorpay';
      secret: string;
      externalId?: string | null;
      scopes?: string[];
    }
  ): Promise<{ ok: boolean; error?: string; data?: any }> {
    const res = await fetch(`${BASE_URL}/connections`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: json?.error?.message || json?.error || 'Failed to connect provider' };
    }
    return { ok: true, data: json?.data };
  },

  async revokeProvider(
    token: string,
    orgId: string,
    provider: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`${BASE_URL}/connections/${provider}?orgId=${orgId}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error?.message || json?.error };
  },

  async listGitHubRepos(token: string, orgId: string): Promise<any[]> {
    const res = await fetch(`${BASE_URL}/github/repos?orgId=${orgId}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data?.repos) ? json.data.repos : [];
  },
};
