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
import { PortalKanbanBoard } from '../components/pm/portal-kanban-board';
import { PortalMilestonesView } from '../components/pm/portal-milestones-view';
import { PortalIssuesView } from '../components/pm/portal-issues-view';
import { PortalTimesheetsView } from '../components/pm/portal-timesheets-view';
import { PortalPmDialogs } from '../components/pm/portal-pm-dialogs';
import { PortalGithubView } from '../components/portal-github-view';
import { PortalRequestsQuotesView } from '../components/portal-requests-quotes-view';
import { PortalPaymentsView } from '../components/portal-payments-view';
import { PortalActivityTimelineView } from '../components/portal-activity-timeline-view';
import { ClientQuote } from '../lib/portal-requests-api';
import { Kanban, Flag, ShieldAlert, Clock, History, Key, RefreshCw, GitBranch, FileText, Receipt, Activity } from 'lucide-react';

const TABS = [
  { id: 'kanban', label: 'Kanban', icon: Kanban },
  { id: 'milestones', label: 'Milestones', icon: Flag },
  { id: 'issues', label: 'Issues', icon: ShieldAlert },
  { id: 'timesheets', label: 'Timesheets', icon: Clock },
  { id: 'requests', label: 'Requests & Quotes', icon: FileText },
  { id: 'payments', label: 'Payments', icon: Receipt },
  { id: 'timeline', label: 'Activity', icon: Activity },
  { id: 'runs', label: 'Deploy Runs', icon: History },
  { id: 'github', label: 'GitHub & Secrets', icon: GitBranch },
  { id: 'vault', label: 'Vault', icon: Key },
];

export default function ClientPortalPage() {
  const { isMounted, token, user, orgName, login, logout } = usePortalSession();
  const [integrations, setIntegrations] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'kanban' | 'milestones' | 'issues' | 'timesheets' | 'requests' | 'payments' | 'timeline' | 'runs' | 'github' | 'vault'>('kanban');
  const [payingQuote, setPayingQuote] = useState<ClientQuote | null>(null);

  useEffect(() => {
    // Clear paying quote when switching sessions, accounts, or logging out
    setPayingQuote(null);
  }, [token, user?.orgId]);

  const [tasks, setTasks] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [timelogs, setTimelogs] = useState<any[]>([]);
  const [timeSummary, setTimeSummary] = useState({ totalHours: 0, billableHours: 0 });
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [connectModal, setConnectModal] = useState<'github' | 'cloudflare' | 'whatsapp' | 'razorpay' | null>(null);
  const [pmModal, setPmModal] = useState<'task' | 'milestone' | 'issue' | 'timelog' | null>(null);

  const loadProjectsAndVault = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [intRes, projRes] = await Promise.all([PortalApi.getIntegrationsStatus(token), PortalApi.listProjects(token)]);
      setIntegrations(intRes);
      setProjects(projRes);
      if (projRes.length > 0) {
        if (!selectedProjectId) setSelectedProjectId(projRes[0].id);
      } else {
        setActiveTab((prev) => (prev === 'kanban' ? 'github' : prev));
      }
    } finally {
      setLoading(false);
    }
  }, [token, selectedProjectId]);

  const loadProjectDetails = useCallback(async (projId: string) => {
    if (!token || !projId) return;
    try {
      const [tList, mList, iList, tLogs, rList] = await Promise.all([
        PortalApi.listTasks(token, projId),
        PortalApi.listMilestones(token, projId),
        PortalApi.listIssues(token, projId),
        PortalApi.listTimelogs(token, projId),
        PortalApi.listRuns(token, undefined, projId),
      ]);
      setTasks(tList);
      setMilestones(mList);
      setIssues(iList);
      setTimelogs(tLogs.timelogs || []);
      setTimeSummary(tLogs.summary || { totalHours: 0, billableHours: 0 });
      setRuns(rList);
    } catch (err) {
      console.error('[PORTAL-DETAILS] Error:', err);
    }
  }, [token]);

  useEffect(() => {
    if (!token || typeof window === 'undefined') return;
    const installationId = new URLSearchParams(window.location.search).get('installation_id');
    if (installationId) {
      PortalApi.connectProvider(token, { provider: 'github', externalId: installationId, secret: 'github_app_installed' }).then(() => {
        window.history.replaceState({}, '', window.location.pathname);
        setActiveTab('github');
        loadProjectsAndVault();
      });
    }
  }, [token, loadProjectsAndVault]);

  useEffect(() => { if (token) loadProjectsAndVault(); }, [token, loadProjectsAndVault]);
  useEffect(() => { if (selectedProjectId) loadProjectDetails(selectedProjectId); }, [selectedProjectId, loadProjectDetails]);

  if (!isMounted) return null;
  if (!token) return <PortalLogin onSuccess={(t, u, r) => login(t, u, r)} />;

  return (
    <div className="min-h-screen bg-[#070b16] text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950">
      <PortalNavbar orgName={orgName} userEmail={user?.email || 'client@org.com'} userName={user?.fullName || user?.name} onLogout={logout} />
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8">
        <PortalProjectsView
          projects={projects} loading={loading} token={token} selectedProjectId={selectedProjectId}
          onSelectProject={(id) => setSelectedProjectId(id)} onConnectGitHub={() => setActiveTab('github')}
          onRefresh={() => { loadProjectsAndVault(); if (selectedProjectId) loadProjectDetails(selectedProjectId); }}
        />

        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id} onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                      isActive ? 'bg-emerald-500 text-slate-950 font-semibold shadow-md shadow-emerald-500/20' : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /><span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
            {selectedProjectId && (
              <button onClick={() => loadProjectDetails(selectedProjectId)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 transition cursor-pointer">
                <RefreshCw className="w-3 h-3" /><span>Sync</span>
              </button>
            )}
          </div>

          {activeTab === 'github' && <PortalGithubView token={token} />}
          {activeTab === 'vault' && <PortalConnectionsCard status={integrations} loading={loading} onConnect={(p) => setConnectModal(p)} />}

          {activeTab === 'kanban' && (
            selectedProjectId ? (
              <PortalKanbanBoard token={token} projectId={selectedProjectId} tasks={tasks} onRefresh={() => loadProjectDetails(selectedProjectId)} onAddTask={() => setPmModal('task')} />
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-8 text-center space-y-3">
                <p className="text-xs text-slate-400">No project deployed yet. Connect your GitHub account to begin.</p>
                <button onClick={() => setActiveTab('github')} className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer">
                  Go to GitHub & Secrets
                </button>
              </div>
            )
          )}
          {activeTab === 'milestones' && selectedProjectId && <PortalMilestonesView milestones={milestones} loading={loading} onAddMilestone={() => setPmModal('milestone')} />}
          {activeTab === 'issues' && selectedProjectId && <PortalIssuesView token={token} issues={issues} loading={loading} onRefresh={() => loadProjectDetails(selectedProjectId)} onAddIssue={() => setPmModal('issue')} />}
          {activeTab === 'timesheets' && selectedProjectId && <PortalTimesheetsView timelogs={timelogs} summary={timeSummary} loading={loading} onAddTimelog={() => setPmModal('timelog')} />}
          {activeTab === 'runs' && selectedProjectId && <PortalRunsHistory runs={runs} loading={loading} />}

          {activeTab === 'requests' && (
            <PortalRequestsQuotesView
              token={token}
              projectId={selectedProjectId}
              onPayQuote={(q) => {
                setPayingQuote(q);
                setActiveTab('payments');
              }}
            />
          )}
          {activeTab === 'payments' && (
            <PortalPaymentsView
              token={token}
              selectedQuote={payingQuote}
              onClearSelectedQuote={() => setPayingQuote(null)}
            />
          )}
          {activeTab === 'timeline' && <PortalActivityTimelineView token={token} />}
        </div>
      </main>

      <PortalConnectDialog isOpen={Boolean(connectModal)} provider={connectModal} token={token} onClose={() => setConnectModal(null)} onSuccess={loadProjectsAndVault} />
      {selectedProjectId && (
        <PortalPmDialogs isOpen={Boolean(pmModal)} type={pmModal} token={token} projectId={selectedProjectId} onClose={() => setPmModal(null)} onSuccess={() => loadProjectDetails(selectedProjectId)} />
      )}

      <footer className="mt-auto border-t border-slate-800/80 bg-[#050811] py-6 px-6 text-center text-xs text-slate-500 space-y-1">
        <p className="font-medium text-slate-400">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN</p>
        <p className="font-mono text-[10px] text-slate-600">Sovereign Project Management & Deliverables Engine (100% In-House VPS)</p>
      </footer>
    </div>
  );
}
