'use client';

import React, { useState } from 'react';
import {
  Globe,
  Github,
  ExternalLink,
  Layers,
  CheckCircle2,
  ShieldCheck,
  Rocket,
  Database,
} from 'lucide-react';
import { PortalApi } from '../lib/portal-api';

interface PortalProjectsViewProps {
  projects: any[];
  loading: boolean;
  token?: string;
  selectedProjectId?: string | null;
  onSelectProject?: (id: string) => void;
  onRefresh?: () => void;
  onConnectGitHub?: () => void;
}

export function PortalProjectsView({
  projects,
  loading,
  token,
  selectedProjectId,
  onSelectProject,
  onRefresh,
  onConnectGitHub,
}: PortalProjectsViewProps) {
  const [actingId, setActingId] = useState<string | null>(null);

  const handleDeploy = async (projectId: string) => {
    if (!token) return;
    setActingId(projectId);
    try {
      await PortalApi.triggerDeploy(token, projectId);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('[DEPLOY] Action failed:', err);
    } finally {
      setActingId(null);
    }
  };

  const handleBackup = async (projectId: string) => {
    if (!token) return;
    setActingId(projectId);
    try {
      await PortalApi.triggerBackup(token, projectId);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('[BACKUP] Action failed:', err);
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <span>Client Deliverables & Project Repositories</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {projects.length} Active
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Select a project to inspect Kanban sprints, milestones, defect reports, and live deployments.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 bg-slate-950/60 border border-slate-800/80 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="p-8 text-center bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-3">
          <Layers className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs font-medium text-slate-300">No projects deployed yet</p>
          <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
            Connect your GitHub and Cloudflare accounts to enable automated project delivery.
          </p>
          {onConnectGitHub && (
            <button
              onClick={onConnectGitHub}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition cursor-pointer shadow-md shadow-emerald-500/20"
            >
              <Github className="w-3.5 h-3.5" />
              <span>Connect GitHub Account</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => {
            const isSelected = selectedProjectId === proj.id;
            const isActing = actingId === proj.id;

            return (
              <div
                key={proj.id}
                onClick={() => onSelectProject && onSelectProject(proj.id)}
                className={`bg-slate-950/70 border rounded-xl p-5 flex flex-col justify-between transition cursor-pointer ${
                  isSelected
                    ? 'border-emerald-500/80 shadow-lg shadow-emerald-500/5 bg-[#091122]'
                    : 'border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-semibold text-slate-100">{proj.name}</h4>
                        {isSelected && (
                          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/20 border border-emerald-500/30 px-1.5 py-0.2 rounded">
                            ACTIVE WORKSPACE
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full inline-block mt-1">
                        {proj.targetType === 'cloudflare_pages' ? 'Cloudflare Pages Edge' : 'Sovereign Linux VPS'}
                      </span>
                    </div>
                    <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> {proj.status}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-slate-400">Live URL:</span>
                      <a
                        href={`https://${proj.domain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-emerald-400 hover:text-emerald-300 font-mono underline flex items-center gap-1"
                      >
                        <span>https://{proj.domain}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="flex items-center gap-2 text-slate-300">
                      <Github className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="text-slate-400">Repository:</span>
                      <span className="font-mono text-slate-200">{proj.repoFullName}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-900 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeploy(proj.id);
                      }}
                      disabled={isActing}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition cursor-pointer"
                    >
                      <Rocket className="w-3 h-3" />
                      <span>{isActing ? 'Deploying...' : '1-Click Deploy'}</span>
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBackup(proj.id);
                      }}
                      disabled={isActing}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 transition cursor-pointer"
                    >
                      <Database className="w-3 h-3" />
                      <span>Snapshot Backup</span>
                    </button>
                  </div>

                  <span className="flex items-center gap-1 text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>SSL Origin Sealing</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
