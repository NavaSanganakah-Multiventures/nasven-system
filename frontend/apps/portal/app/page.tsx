'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { usePortalSession } from '../lib/use-portal-session';
import { PortalApi } from '../lib/portal-api';
import { PortalNavbar } from '../components/portal-navbar';
import { PortalLogin } from '../components/portal-login';
import { PortalConnectionsCard } from '../components/portal-connections-card';
import { PortalConnectDialog } from '../components/portal-connect-dialog';
import { PortalProjectsView } from '../components/portal-projects-view';
import { PortalRunsHistory } from '../components/portal-runs-history';
import { Sparkles, RefreshCw } from 'lucide-react';

export default function ClientPortalPage() {
  const { isMounted, token, user, orgName, login, logout } = usePortalSession();
  const [integrations, setIntegrations] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [connectModal, setConnectModal] = useState<
    'github' | 'cloudflare' | 'whatsapp' | 'razorpay' | null
  >(null);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [intRes, projRes, runsRes] = await Promise.all([
        PortalApi.getIntegrationsStatus(token),
        PortalApi.listProjects(token),
        PortalApi.listRuns(token),
      ]);
      setIntegrations(intRes);
      setProjects(projRes);
      setRuns(runsRes);
    } catch (err) {
      console.error('[CLIENT-PORTAL] Data load error:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) loadData();
  }, [token, loadData]);

  if (!isMounted) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#060913] text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
          <span className="text-xs font-mono tracking-widest uppercase text-slate-400">
            NASVEN Client Portal
          </span>
        </div>
      </div>
    );
  }

  if (!token) {
    return <PortalLogin onSuccess={(t, u, r) => { login(t, u, r); }} />;
  }

  return (
    <div className="min-h-screen bg-[#070b16] text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950">
      <PortalNavbar
        orgName={orgName}
        userEmail={user?.email || 'client@organization.com'}
        userName={user?.fullName || user?.name}
        onLogout={logout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8">
        {/* Client Welcome Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0d1627] via-[#091120] to-[#070b16] border border-slate-800 p-6 md:p-8 shadow-xl">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Dedicated Enterprise Deliverables Vault</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold font-serif tracking-tight text-slate-100">
                Welcome, {orgName}
              </h1>
              <p className="text-xs md:text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
                Manage your code repositories, Cloudflare edge hosting, and monitor live website deployments from your self-service portal.
              </p>
            </div>

            <button
              onClick={loadData}
              disabled={loading}
              className="self-start md:self-auto flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 hover:text-emerald-400 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>

        {/* Section 1: Live Deliverables & Websites */}
        <PortalProjectsView projects={projects} loading={loading} />

        {/* Section 2: Infrastructure Vault (GitHub & Cloudflare) */}
        <PortalConnectionsCard
          status={integrations}
          loading={loading}
          onConnect={(p) => setConnectModal(p)}
        />

        {/* Section 3: Execution & Deployment Runs History */}
        <PortalRunsHistory runs={runs} loading={loading} />
      </main>

      {/* Connect Modal */}
      <PortalConnectDialog
        isOpen={Boolean(connectModal)}
        provider={connectModal}
        token={token}
        onClose={() => setConnectModal(null)}
        onSuccess={loadData}
      />

      {/* Sovereign Footer */}
      <footer className="mt-auto border-t border-slate-800/80 bg-[#050811] py-6 px-6 text-center text-xs text-slate-500 space-y-1">
        <p className="font-medium text-slate-400">
          NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
        </p>
        <p className="font-mono text-[10px] text-slate-600">
          Director: Acharya Pandit Dheerendra Tripathi | Sovereign VPS Data Layer (Zero Vendor Lock-in)
        </p>
      </footer>
    </div>
  );
}

