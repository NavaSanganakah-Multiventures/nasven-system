/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Standalone Client Portal — GitHub Repositories & Secrets API (Rule 16)
 * Rule 12 (< 250 lines)
 */

const BASE_URL = '/api/v1';

function authHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  defaultBranch: string;
  htmlUrl: string;
  description: string | null;
  updatedAt: string;
}

export interface GitHubCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
}

export interface GitHubSecret {
  name: string;
  createdAt: string;
  updatedAt: string;
}

export const PortalGithubApi = {
  async getInstallUrl(
    token: string,
    orgId?: string
  ): Promise<{ installUrl: string; isConfigured: boolean; appName: string } | null> {
    const qs = orgId ? `?orgId=${orgId}` : '';
    const res = await fetch(`${BASE_URL}/portal/github/install-url${qs}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && json?.data ? json.data : null;
  },

  async listRepositories(token: string, orgId?: string): Promise<GitHubRepo[]> {
    const qs = orgId ? `?orgId=${orgId}` : '';
    const res = await fetch(`${BASE_URL}/portal/github/repos${qs}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data?.repos) ? json.data.repos : [];
  },

  async getCommits(
    token: string,
    owner: string,
    repo: string,
    orgId?: string
  ): Promise<GitHubCommit[]> {
    const qs = orgId ? `?orgId=${orgId}` : '';
    const res = await fetch(`${BASE_URL}/portal/github/repos/${owner}/${repo}/commits${qs}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data?.commits) ? json.data.commits : [];
  },

  async listSecrets(
    token: string,
    owner: string,
    repo: string,
    orgId?: string
  ): Promise<GitHubSecret[]> {
    const qs = orgId ? `?orgId=${orgId}` : '';
    const res = await fetch(`${BASE_URL}/portal/github/repos/${owner}/${repo}/secrets${qs}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data?.secrets) ? json.data.secrets : [];
  },

  async setSecret(
    token: string,
    owner: string,
    repo: string,
    name: string,
    value: string,
    orgId?: string
  ): Promise<{ ok: boolean; message?: string; error?: string }> {
    const qs = orgId ? `?orgId=${orgId}` : '';
    const res = await fetch(
      `${BASE_URL}/portal/github/repos/${owner}/${repo}/secrets/${encodeURIComponent(name)}${qs}`,
      {
        method: 'PUT',
        headers: authHeaders(token),
        body: JSON.stringify({ value }),
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: json?.error?.message || json?.error || 'Failed to set secret' };
    }
    return { ok: true, message: json?.message };
  },

  async deleteSecret(
    token: string,
    owner: string,
    repo: string,
    name: string,
    orgId?: string
  ): Promise<{ ok: boolean; error?: string }> {
    const qs = orgId ? `?orgId=${orgId}` : '';
    const res = await fetch(
      `${BASE_URL}/portal/github/repos/${owner}/${repo}/secrets/${encodeURIComponent(name)}${qs}`,
      {
        method: 'DELETE',
        headers: authHeaders(token),
      }
    );
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error?.message || json?.error };
  },
};

