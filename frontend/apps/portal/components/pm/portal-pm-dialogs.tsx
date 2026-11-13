'use client';

import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { PortalApi } from '../../lib/portal-api';

interface DialogProps {
  isOpen: boolean;
  type: 'task' | 'milestone' | 'issue' | 'timelog' | null;
  token: string;
  projectId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function PortalPmDialogs({
  isOpen,
  type,
  token,
  projectId,
  onClose,
  onSuccess,
}: DialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [severity, setSeverity] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [estHours, setEstHours] = useState('4');
  const [assigneeName, setAssigneeName] = useState('');
  const [hours, setHours] = useState('2');
  const [isBillable, setIsBillable] = useState(true);

  if (!isOpen || !type) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (type === 'task') {
        const res = await PortalApi.createTask(token, projectId, {
          title,
          description: desc,
          priority,
          assigneeName,
          dueDate: dueDate || null,
          estimatedHours: Number(estHours) || 0,
        });
        if (res.error) throw new Error(res.error);
      } else if (type === 'milestone') {
        const res = await PortalApi.createMilestone(token, projectId, {
          name: title,
          description: desc,
          endDate: dueDate || null,
        });
        if (res.error) throw new Error(res.error);
      } else if (type === 'issue') {
        const res = await PortalApi.createIssue(token, projectId, {
          title,
          description: desc,
          severity,
        });
        if (res.error) throw new Error(res.error);
      } else if (type === 'timelog') {
        const res = await PortalApi.createTimelog(token, projectId, {
          hours: Number(hours) || 0,
          isBillable,
          notes: desc,
        });
        if (res.error) throw new Error(res.error);
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    switch (type) {
      case 'task': return 'Create Work Task';
      case 'milestone': return 'Define Target Phase / Milestone';
      case 'issue': return 'Report Bug / Defect';
      case 'timelog': return 'Log Work Hours';
      default: return '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#0b101e] border border-slate-800 w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-sm font-semibold text-slate-100">{getTitle()}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {type !== 'timelog' && (
            <div>
              <label className="block text-slate-400 font-mono text-[11px] mb-1">
                {type === 'milestone' ? 'Phase Name *' : 'Title *'}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === 'milestone' ? 'e.g. Sprint 2: Frontend & API' : 'e.g. Implement Webhook Retries'}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          <div>
            <label className="block text-slate-400 font-mono text-[11px] mb-1">
              {type === 'timelog' ? 'Work Notes' : 'Description'}
            </label>
            <textarea
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Provide technical context or acceptance criteria..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {type === 'task' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-mono text-[11px] mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 font-mono text-[11px] mb-1">Assignee</label>
                <input
                  type="text"
                  value={assigneeName}
                  onChange={(e) => setAssigneeName(e.target.value)}
                  placeholder="e.g. Lead Engineer"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-mono text-[11px] mb-1">Est. Hours</label>
                <input
                  type="number"
                  step="0.5"
                  value={estHours}
                  onChange={(e) => setEstHours(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-mono text-[11px] mb-1">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                />
              </div>
            </div>
          )}

          {type === 'issue' && (
            <div>
              <label className="block text-slate-400 font-mono text-[11px] mb-1">Severity</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
              >
                <option value="MINOR">MINOR</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="MAJOR">MAJOR</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          )}

          {type === 'timelog' && (
            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-slate-400 font-mono text-[11px] mb-1">Hours Spent *</label>
                <input
                  type="number"
                  step="0.25"
                  required
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                />
              </div>
              <div className="pt-4">
                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={isBillable}
                    onChange={(e) => setIsBillable(e.target.checked)}
                    className="rounded bg-slate-900 border-slate-800 text-emerald-500"
                  />
                  <span>Billable Client Work</span>
                </label>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium cursor-pointer"
            >
              {loading ? 'Saving...' : 'Save & Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

