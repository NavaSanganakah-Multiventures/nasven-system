'use client';

import React from 'react';
import { Globe, Github, ExternalLink, Layers, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';

interface PortalProjectsViewProps {
  projects: any[];
  loading: boolean;
}

export function PortalProjectsView({ projects, loading }: PortalProjectsViewProps) {
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <span>Deployed Deliverables & Live Properties</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {projects.length} Active
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Production websites, applications, and custom software delivered and hosted for your organization.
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
        <div className="p-8 text-center bg-slate-950/60 border border-slate-800/80 rounded-xl">
          <Layers className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-300">No projects deployed yet</p>
          <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto">
            Once you connect your GitHub and Cloudflare accounts above, our deployment engine will provision your repository and live domain.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between hover:border-slate-700 transition"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-100">{proj.name}</h4>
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

              <div className="mt-5 pt-3 border-t border-slate-900 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span className="flex items-center gap-1 text-emerald-400/90">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Origin CA SSL Active</span>
                </span>
                <span>{new Date(proj.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

