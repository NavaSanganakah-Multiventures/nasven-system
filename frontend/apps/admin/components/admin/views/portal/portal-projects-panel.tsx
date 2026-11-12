'use client';

import React, { useState } from 'react';
import { Plus, Rocket, Database, Shield, Trash2, Globe, ExternalLink, Loader2 } from 'lucide-react';
import { PortalProject } from './portal-types';

interface ProjectsPanelProps {
  projects: PortalProject[];
  loading: boolean;
  onDeploy: (projectId: string) => Promise<void>;
  onMigrate: (projectId: string) => Promise<void>;
  onBackup: (projectId: string) => Promise<void>;
  onDelete: (projectId: string) => Promise<void>;
  onCreateProject: (data: {
    name: string;
    targetType: 'cloudflare_pages' | 'nasven_vps';
    repoFullName: string;
    domain: string;
  }) => Promise<boolean>;
}

export function PortalProjectsPanel({
  projects,
  loading,
  onDeploy,
  onMigrate,
  onBackup,
  onDelete,
  onCreateProject,
}: ProjectsPanelProps) {
  const [showModal, setShowModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    targetType: 'cloudflare_pages' as 'cloudflare_pages' | 'nasven_vps',
    repoFullName: '',
    domain: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onCreateProject(formData);
    if (ok) {
      setShowModal(false);
      setFormData({
        name: '',
        targetType: 'cloudflare_pages',
        repoFullName: '',
        domain: '',
      });
    }
  };

  const handleAction = async (id: string, action: () => Promise<void>) => {
    setActionLoading(id);
    try {
      await action();
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <span>Client Projects & Deliverables</span>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
              {projects.length} Total
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Cloudflare Pages and Dedicated VPS deployments with automated reverse proxy
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-medium text-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Project
        </button>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-slate-500 font-mono">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-slate-800 rounded-xl">
          <p className="text-xs text-slate-400">No client projects registered for this tenant</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-100">{proj.name}</h4>
                    <p className="text-xs font-mono text-slate-400 mt-0.5">{proj.repoFullName}</p>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      proj.status === 'ACTIVE'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    }`}
                  >
                    {proj.status}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
                  <Globe className="w-3.5 h-3.5 text-amber-400" />
                  <a
                    href={`https://${proj.domain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline flex items-center gap-1 font-mono text-xs"
                  >
                    {proj.domain} <ExternalLink className="w-3 h-3 text-slate-500" />
                  </a>
                  <span className="text-slate-600">|</span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {proj.targetType === 'cloudflare_pages' ? 'Pages Edge' : 'VPS Caddy'}
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    disabled={actionLoading === proj.id}
                    onClick={() => handleAction(proj.id, () => onDeploy(proj.id))}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-medium transition cursor-pointer"
                  >
                    {actionLoading === proj.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Rocket className="w-3 h-3" />
                    )}
                    Deploy
                  </button>
                  <button
                    disabled={actionLoading === proj.id}
                    onClick={() => handleAction(proj.id, () => onMigrate(proj.id))}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium transition cursor-pointer"
                  >
                    <Database className="w-3 h-3" /> Migrate
                  </button>
                  <button
                    disabled={actionLoading === proj.id}
                    onClick={() => handleAction(proj.id, () => onBackup(proj.id))}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium transition cursor-pointer"
                  >
                    <Shield className="w-3 h-3" /> Backup
                  </button>
                </div>
                <button
                  onClick={() => onDelete(proj.id)}
                  className="text-slate-500 hover:text-rose-400 transition p-1 cursor-pointer"
                  title="Delete Project"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6">
            <h4 className="text-base font-semibold text-slate-100">Create New Client Project</h4>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Project Name</label>
                <input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Avantika Frozen Web"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Target Engine</label>
                <select
                  value={formData.targetType}
                  onChange={(e) =>
                    setFormData({ ...formData, targetType: e.target.value as any })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                >
                  <option value="cloudflare_pages">Cloudflare Pages (Client Account)</option>
                  <option value="nasven_vps">NASVEN VPS (Dedicated Caddy)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">GitHub Repository (Full Name)</label>
                <input
                  required
                  value={formData.repoFullName}
                  onChange={(e) => setFormData({ ...formData, repoFullName: e.target.value })}
                  placeholder="e.g. avantika-frozen/web"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Client Domain</label>
                <input
                  required
                  value={formData.domain}
                  onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                  placeholder="e.g. avantikafrozen.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-medium text-xs"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
