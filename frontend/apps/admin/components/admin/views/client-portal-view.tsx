'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Building2, Rocket, RefreshCw, Flame } from 'lucide-react';
import { AdminTenant } from '@/lib/admin-api';
import { PortalApi } from './portal/portal-api';
import { IntegrationSummary, PortalProject, PortalRun } from './portal/portal-types';
import { PortalConnectionsPanel } from './portal/portal-connections-panel';
import { PortalClientReposPanel } from './portal/portal-client-repos-panel';
import { PortalProjectsPanel } from './portal/portal-projects-panel';
import { PortalRunsTable } from './portal/portal-runs-table';
import { PortalOffboardModal } from './portal/portal-offboard-modal';
import { PortalConnectModal } from './portal/portal-connect-modal';

interface ClientPortalViewProps {
  token: string | null;
  tenants: AdminTenant[];
}

export function ClientPortalView({ token, tenants }: ClientPortalViewProps) {
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [status, setStatus] = useState<IntegrationSummary | null>(null);
  const [projects, setProjects] = useState<PortalProject[]>([]);
  const [runs, setRuns] = useState<PortalRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [showOffboardModal, setShowOffboardModal] = useState(false);
  const [connectProvider, setConnectProvider] = useState<
    'github' | 'cloudflare' | 'whatsapp' | 'razorpay' | null
  >(null);

  // Default to first tenant
  useEffect(() => {
    if (!selectedOrgId && tenants.length > 0) {
      setSelectedOrgId(tenants[0].id);
    }
  }, [tenants, selectedOrgId]);

  const loadData = useCallback(async () => {
    if (!token || !selectedOrgId) return;
    setLoading(true);
    try {
      const [statusRes, projRes, runsRes] = await Promise.all([
        PortalApi.getStatus(token, selectedOrgId),
        PortalApi.listProjects(token, selectedOrgId),
        PortalApi.listRuns(token, selectedOrgId),
      ]);
      setStatus(statusRes);
      setProjects(projRes);
      setRuns(runsRes);
    } finally {
      setLoading(false);
    }
  }, [token, selectedOrgId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateProject = async (data: any) => {
    if (!token || !selectedOrgId) return false;
    const res = await PortalApi.createProject(token, { ...data, orgId: selectedOrgId });
    if (res.ok) {
      await loadData();
      return true;
    }
    alert(res.error || 'Failed to create project');
    return false;
  };

  const handleDeploy = async (projectId: string) => {
    if (!token || !selectedOrgId) return;
    const res = await PortalApi.triggerDeploy(token, selectedOrgId, projectId);
    if (!res.ok) alert(res.error || 'Deploy failed');
    await loadData();
  };

  const handleMigrate = async (projectId: string) => {
    if (!token || !selectedOrgId) return;
    const res = await PortalApi.triggerMigrate(token, selectedOrgId, projectId);
    if (!res.ok) alert(res.error || 'Migrate failed');
    await loadData();
  };

  const handleBackup = async (projectId: string) => {
    if (!token || !selectedOrgId) return;
    const res = await PortalApi.triggerBackup(token, selectedOrgId, projectId);
    if (!res.ok) alert(res.error || 'Backup failed');
    await loadData();
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!token || !selectedOrgId || !confirm('Are you sure you want to delete this project?')) return;
    const res = await PortalApi.deleteProject(token, selectedOrgId, projectId);
    if (!res.ok) alert(res.error || 'Delete failed');
    await loadData();
  };

  const handleConfirmOffboard = async (confirmation: string) => {
    if (!token || !selectedOrgId) return { ok: false, error: 'No client selected' };
    const res = await PortalApi.offboardClient(token, selectedOrgId, confirmation);
    if (res.ok) {
      await loadData();
    }
    return res;
  };

  const currentOrg = tenants.find((t) => t.id === selectedOrgId);

  return (
    <div className="space-y-6">
      {/* Header & Tenant Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 rounded-2xl p-5 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-amber-500/20">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 font-serif">
              Client Deliverables & Integrations Portal
            </h2>
            <p className="text-xs text-slate-400">
              Rule 16 Sovereign Client Infrastructure, Deployments & AES-256-GCM Vault
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
            <Building2 className="w-4 h-4 text-amber-500" />
            <select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="bg-transparent text-xs text-slate-200 focus:outline-none pr-4"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id} className="bg-slate-900 text-slate-200">
                  {t.name} ({t.slug})
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
            title="Refresh All"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Panel 1: Third-Party Connections Vault */}
      <PortalConnectionsPanel
        status={status}
        loading={loading}
        onConnect={(p) => setConnectProvider(p)}
      />

      {/* Panel 2: Client Authorized Repositories & AI Engineering */}
      {selectedOrgId && (
        <PortalClientReposPanel
          orgId={selectedOrgId}
          token={token}
        />
      )}

      {/* Panel 3: Projects Engine */}
      <PortalProjectsPanel
        projects={projects}
        loading={loading}
        onDeploy={handleDeploy}
        onMigrate={handleMigrate}
        onBackup={handleBackup}
        onDelete={handleDeleteProject}
        onCreateProject={handleCreateProject}
      />

      {/* Panel 3: Execution Runs & Telemetry */}
      <PortalRunsTable runs={runs} loading={loading} onRefresh={loadData} />

      {/* Danger Zone: Human-Only Offboard (Rule 16 §4) */}
      <div className="p-4 bg-rose-950/20 border border-rose-900/40 rounded-2xl flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-rose-300 uppercase tracking-wider">
            Danger Zone — Client Teardown
          </h4>
          <p className="text-[11px] text-rose-400/80 mt-0.5">
            Cryptographically shred stored credentials and sever all third-party integrations (Human-Only)
          </p>
        </div>
        <button
          onClick={() => setShowOffboardModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-600/40 text-xs font-medium transition cursor-pointer"
        >
          <Flame className="w-3.5 h-3.5" /> Offboard Client
        </button>
      </div>

      <PortalConnectModal
        isOpen={Boolean(connectProvider)}
        provider={connectProvider}
        orgId={selectedOrgId}
        token={token}
        onClose={() => setConnectProvider(null)}
        onSuccess={loadData}
      />

      <PortalOffboardModal
        orgName={currentOrg?.name || 'Selected Client'}
        isOpen={showOffboardModal}
        onClose={() => setShowOffboardModal(false)}
        onConfirm={handleConfirmOffboard}
      />
    </div>
  );
}
