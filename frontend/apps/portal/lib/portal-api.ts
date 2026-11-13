/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Standalone Client Portal — Typed API Engine (Rule 16 §1, Rule 12 < 250 lines)
 */

const BASE_URL = '/api/v1';

function authHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export const PortalApi = {
  async login(email: string, password: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return res.json();
  },

  async verify2FA(twoFactorToken: string, otpCode: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/auth/2fa/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ twoFactorToken, otpCode }),
    });
    return res.json();
  },

  async getIntegrationsStatus(token: string, orgId?: string): Promise<any> {
    const url = orgId ? `${BASE_URL}/portal/integrations/status?orgId=${orgId}` : `${BASE_URL}/portal/integrations/status`;
    const res = await fetch(url, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && json?.data ? json.data : null;
  },

  async listProjects(token: string, orgId?: string): Promise<any[]> {
    const url = orgId ? `${BASE_URL}/portal/projects?orgId=${orgId}` : `${BASE_URL}/portal/projects`;
    const res = await fetch(url, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async listRuns(token: string, orgId?: string, projectId?: string): Promise<any[]> {
    const params = new URLSearchParams();
    if (orgId) params.set('orgId', orgId);
    if (projectId) params.set('projectId', projectId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${BASE_URL}/portal/runs${qs}`, { headers: authHeaders(token) });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async triggerDeploy(token: string, projectId: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/deploy`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return res.json();
  },

  async triggerBackup(token: string, projectId: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/backup`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return res.json();
  },

  /* Project Management Suite (Zoho Projects++) */
  async listTasks(token: string, projectId: string, filters?: any): Promise<any[]> {
    const params = new URLSearchParams(filters || {});
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/tasks${qs}`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async createTask(token: string, projectId: string, data: any): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/tasks`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async updateTaskStatus(token: string, taskId: string, status: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ status }),
    });
    return res.json();
  },

  async deleteTask(token: string, taskId: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/tasks/${taskId}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return res.json();
  },

  async listMilestones(token: string, projectId: string): Promise<any[]> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/milestones`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async createMilestone(token: string, projectId: string, data: any): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/milestones`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async listIssues(token: string, projectId: string): Promise<any[]> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/issues`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && Array.isArray(json?.data) ? json.data : [];
  },

  async createIssue(token: string, projectId: string, data: any): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/issues`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async updateIssue(token: string, issueId: string, data: any): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/issues/${issueId}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async listTimelogs(token: string, projectId: string): Promise<{ timelogs: any[]; summary: any }> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/timelogs`, {
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return res.ok && json?.data
      ? { timelogs: json.data, summary: json.summary || { totalHours: 0, billableHours: 0 } }
      : { timelogs: [], summary: { totalHours: 0, billableHours: 0 } };
  },

  async createTimelog(token: string, projectId: string, data: any): Promise<any> {
    const res = await fetch(`${BASE_URL}/portal/projects/${projectId}/timelogs`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async connectProvider(
    token: string,
    payload: {
      provider: 'github' | 'cloudflare' | 'whatsapp' | 'razorpay';
      secret: string;
      externalId?: string | null;
      scopes?: string[];
      orgId?: string;
    }
  ): Promise<{ ok: boolean; error?: string; data?: any }> {
    const res = await fetch(`${BASE_URL}/portal/connections`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: json?.error?.message || json?.error || 'Connection failed' };
    }
    return { ok: true, data: json?.data };
  },

  async revokeProvider(token: string, provider: string, orgId?: string): Promise<{ ok: boolean; error?: string }> {
    const url = orgId ? `${BASE_URL}/portal/connections/${provider}?orgId=${orgId}` : `${BASE_URL}/portal/connections/${provider}`;
    const res = await fetch(url, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, error: json?.error?.message || json?.error };
  },
};
