/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * System Telemetry, Disaster Recovery & Module Mesh API Client
 * Rule 12 compliant: Sub-250 lines modular client.
 */

const BASE_URL = '/api/v1';

export interface OrgModulesConfig {
  orgId: string;
  orgName: string;
  orgType: string;
  enabledModules: string[];
  moduleSettings: Record<string, any>;
}

export interface BackupSnapshot {
  snapshotName: string;
  filePath: string;
  sizeBytes: number;
  sizeFormatted: string;
  createdAt: string;
  encryption: string;
  r2Synced?: boolean;
}

export interface BackupStatus {
  lastBackupAt: string | null;
  lastSnapshotName: string | null;
  totalSnapshots: number;
  status: 'IDLE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  lastSizeFormatted?: string;
  r2Synced?: boolean;
}

export interface SystemJob {
  id: string;
  org_id: string;
  job_type: string;
  payload: any;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  result?: any;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export const systemTelemetryApi = {
  // --- Cross-Module Mesh (Rule 09) ---
  async getOrgModules(
    token: string,
    orgId: string
  ): Promise<{ success: boolean; data?: OrgModulesConfig; error?: any }> {
    const res = await fetch(`${BASE_URL}/auth/org-modules?orgId=${encodeURIComponent(orgId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async updateOrgModules(
    token: string,
    orgId: string,
    enabledModules: string[]
  ): Promise<{ success: boolean; data?: OrgModulesConfig; message?: string; error?: any }> {
    const res = await fetch(`${BASE_URL}/auth/org-modules?orgId=${encodeURIComponent(orgId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ enabledModules }),
    });
    return res.json();
  },

  // --- Tenant Lifecycle (Suspend / Activate) ---
  async suspendTenant(
    token: string,
    orgId: string
  ): Promise<{ success: boolean; message?: string; error?: any }> {
    const res = await fetch(`${BASE_URL}/system/tenants/${encodeURIComponent(orgId)}/suspend`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async activateTenant(
    token: string,
    orgId: string
  ): Promise<{ success: boolean; message?: string; error?: any }> {
    const res = await fetch(`${BASE_URL}/system/tenants/${encodeURIComponent(orgId)}/activate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  // --- Disaster Recovery & Encrypted Snapshots ---
  async getBackupStatus(
    token: string
  ): Promise<{ success: boolean; data?: BackupStatus; error?: any }> {
    const res = await fetch(`${BASE_URL}/system/backups/status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async listBackupSnapshots(
    token: string
  ): Promise<{ success: boolean; data?: { total: number; snapshots: BackupSnapshot[] }; error?: any }> {
    const res = await fetch(`${BASE_URL}/system/backups`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async triggerBackup(
    token: string
  ): Promise<{ success: boolean; data?: any; message?: string; error?: any }> {
    const res = await fetch(`${BASE_URL}/system/backups/trigger`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  // --- Heavy Worker Pipeline Telemetry ---
  async listJobs(
    token: string
  ): Promise<{ success: boolean; total?: number; data?: SystemJob[]; error?: any }> {
    const res = await fetch(`${BASE_URL}/jobs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },
};

