'use client';

import React, { useState } from 'react';
import { Plus, CheckCircle2, Clock, AlertTriangle, ArrowRight, ArrowLeft, Trash2 } from 'lucide-react';
import { PortalApi } from '../../lib/portal-api';

interface Task {
  id: string;
  title: string;
  description?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
  assigneeName?: string;
  dueDate?: string;
  estimatedHours?: number;
  tags?: string[];
}

interface PortalKanbanBoardProps {
  token: string;
  projectId: string;
  tasks: Task[];
  onRefresh: () => void;
  onAddTask: () => void;
}

const COLUMNS: { id: Task['status']; label: string; color: string }[] = [
  { id: 'TODO', label: 'To Do', color: 'border-slate-700 bg-slate-900/40 text-slate-300' },
  { id: 'IN_PROGRESS', label: 'In Progress', color: 'border-sky-500/40 bg-sky-950/20 text-sky-400' },
  { id: 'IN_REVIEW', label: 'In Review', color: 'border-amber-500/40 bg-amber-950/20 text-amber-400' },
  { id: 'DONE', label: 'Done', color: 'border-emerald-500/40 bg-emerald-950/20 text-emerald-400' },
];

export function PortalKanbanBoard({
  token,
  projectId,
  tasks,
  onRefresh,
  onAddTask,
}: PortalKanbanBoardProps) {
  const [movingId, setMovingId] = useState<string | null>(null);

  const moveStatus = async (taskId: string, newStatus: Task['status']) => {
    setMovingId(taskId);
    try {
      await PortalApi.updateTaskStatus(token, taskId, newStatus);
      onRefresh();
    } catch (err) {
      console.error('[KANBAN] Move failed:', err);
    } finally {
      setMovingId(null);
    }
  };

  const deleteTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await PortalApi.deleteTask(token, taskId);
      onRefresh();
    } catch (err) {
      console.error('[KANBAN] Delete failed:', err);
    }
  };

  const getPriorityBadge = (priority: Task['priority']) => {
    switch (priority) {
      case 'CRITICAL':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'HIGH':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'LOW':
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
      default:
        return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <span>Sovereign Kanban Board</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
              Linear-Speed
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time pipeline coupled directly to code deliverables and releases.
          </p>
        </div>
        <button
          onClick={onAddTask}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-xs shadow-lg shadow-emerald-500/20 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Task</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((col, colIdx) => {
          const colTasks = tasks.filter((t) => t.status === col.id);
          return (
            <div
              key={col.id}
              className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 flex flex-col min-h-[450px]"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-3">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg border ${col.color}`}>
                  {col.label}
                </span>
                <span className="text-xs font-mono text-slate-500">{colTasks.length}</span>
              </div>

              <div className="space-y-3 flex-1 overflow-y-auto">
                {colTasks.length === 0 ? (
                  <div className="h-32 flex items-center justify-center border border-dashed border-slate-800/60 rounded-xl text-[11px] text-slate-600">
                    No tasks in {col.label}
                  </div>
                ) : (
                  colTasks.map((t) => (
                    <div
                      key={t.id}
                      className="group bg-[#090f1e] hover:bg-[#0d1629] border border-slate-800/80 hover:border-slate-700 p-3.5 rounded-xl transition shadow-sm space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${getPriorityBadge(t.priority)}`}>
                          {t.priority}
                        </span>
                        <button
                          onClick={() => deleteTask(t.id)}
                          className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      <h4 className="text-xs font-medium text-slate-200 leading-snug">{t.title}</h4>
                      {t.description && (
                        <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                          {t.description}
                        </p>
                      )}

                      <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                        <span>{t.assigneeName || 'Unassigned'}</span>
                        {t.estimatedHours ? <span>{t.estimatedHours}h est</span> : null}
                      </div>

                      {/* Quick Shift Controls */}
                      <div className="pt-1 flex items-center justify-between">
                        {colIdx > 0 ? (
                          <button
                            onClick={() => moveStatus(t.id, COLUMNS[colIdx - 1].id)}
                            disabled={movingId === t.id}
                            className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
                            title="Move left"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                        ) : <div />}

                        {colIdx < COLUMNS.length - 1 ? (
                          <button
                            onClick={() => moveStatus(t.id, COLUMNS[colIdx + 1].id)}
                            disabled={movingId === t.id}
                            className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-emerald-400 cursor-pointer"
                            title="Move right"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

