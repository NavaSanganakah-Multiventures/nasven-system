'use client';

import React from 'react';
import { Flag, Calendar, CheckCircle2, Clock, Plus } from 'lucide-react';

interface Milestone {
  id: string;
  name: string;
  description?: string;
  status: 'UPCOMING' | 'ACTIVE' | 'COMPLETED';
  startDate?: string;
  endDate?: string;
  totalTasks?: number;
  completedTasks?: number;
}

interface PortalMilestonesViewProps {
  milestones: Milestone[];
  loading: boolean;
  onAddMilestone: () => void;
}

export function PortalMilestonesView({
  milestones,
  loading,
  onAddMilestone,
}: PortalMilestonesViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Flag className="w-4 h-4 text-emerald-400" />
            <span>Target Milestones & Release Phases</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Key deliverables, contract sprints, and target completion deadlines.
          </p>
        </div>
        <button
          onClick={onAddMilestone}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-xs shadow-lg shadow-emerald-500/20 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Phase</span>
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-slate-950/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : milestones.length === 0 ? (
        <div className="p-8 text-center bg-slate-950/60 border border-slate-800/80 rounded-2xl">
          <Flag className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-300">No project milestones created yet</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Create structured sprints or release phases to track milestone deliverables.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {milestones.map((m) => {
            const total = m.totalTasks || 0;
            const completed = m.completedTasks || 0;
            const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

            return (
              <div
                key={m.id}
                className="bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 p-5 rounded-2xl transition space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-100">{m.name}</h4>
                    {m.description && (
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {m.description}
                      </p>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      m.status === 'COMPLETED'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : m.status === 'ACTIVE'
                        ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono text-slate-400">
                    <span>Progress ({completed}/{total} tasks)</span>
                    <span className="text-emerald-400 font-semibold">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-900 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {m.endDate ? new Date(m.endDate).toLocaleDateString() : 'No Deadline'}
                    </span>
                  </div>
                  <span>{m.status === 'COMPLETED' ? 'Delivered' : 'In Sprints'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

