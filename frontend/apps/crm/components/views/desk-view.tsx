'use client';

import React, { useState, useMemo } from 'react';
import {
  LifeBuoy,
  Plus,
  AlertTriangle,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Filter,
  Send,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { DeskTicket, TicketPriority, TicketStatus, TicketMessage } from '@/lib/types';
import { apiClient } from '@/lib/api-client';

export function DeskView() {
  const { tickets, createTicket, updateTicketStatus, escalateTicket, showToast } = useCrm();

  const [filterStatus, setFilterStatus] = useState<TicketStatus | 'ALL'>('ALL');
  const [filterPriority, setFilterPriority] = useState<TicketPriority | 'ALL'>('ALL');
  const [filterSlaBreached, setFilterSlaBreached] = useState<boolean>(false);

  // New ticket modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPriority, setNewPriority] = useState<TicketPriority>('MEDIUM');
  const [isCreating, setIsCreating] = useState(false);

  // Selected ticket conversation drawer
  const [selectedTicket, setSelectedTicket] = useState<DeskTicket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (filterStatus !== 'ALL' && t.status !== filterStatus) return false;
      if (filterPriority !== 'ALL' && t.priority !== filterPriority) return false;
      if (filterSlaBreached && !t.sla?.isBreached) return false;
      return true;
    });
  }, [tickets, filterStatus, filterPriority, filterSlaBreached]);

  const stats = useMemo(() => {
    const total = tickets.length;
    const open = tickets.filter((t) => t.status === 'OPEN').length;
    const inProgress = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
    const resolved = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
    const breached = tickets.filter((t) => t.sla?.isBreached).length;
    return { total, open, inProgress, resolved, breached };
  }, [tickets]);

  const handleOpenConversation = async (ticket: DeskTicket) => {
    setSelectedTicket(ticket);
    try {
      const res = await apiClient.listTicketMessages(ticket.id);
      setMessages(res.messages);
    } catch {
      setMessages([]);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !newMessage.trim()) return;

    setIsSendingMessage(true);
    try {
      const created = await apiClient.createTicketMessage(selectedTicket.id, newMessage.trim(), isInternalNote);
      setMessages((prev) => [...prev, created]);
      setNewMessage('');
      showToast('Reply sent successfully');
    } catch {
      showToast('Failed to send reply');
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleCreateTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) return;

    setIsCreating(true);
    try {
      await createTicket({
        subject: newSubject.trim(),
        description: newDescription.trim() || undefined,
        priority: newPriority,
      });
      setNewSubject('');
      setNewDescription('');
      setNewPriority('MEDIUM');
      setIsCreateOpen(false);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">Open Tickets</div>
            <div className="text-xl font-bold text-neutral-900 dark:text-white mt-0.5">{stats.open}</div>
          </div>
          <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">In Progress</div>
            <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">{stats.inProgress}</div>
          </div>
          <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">SLA Breached</div>
            <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-0.5">{stats.breached}</div>
          </div>
          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">Resolved</div>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{stats.resolved}</div>
          </div>
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Filter and Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as any)}
            className="text-xs px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
          >
            <option value="ALL">All Status ({tickets.length})</option>
            <option value="OPEN">OPEN</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="CLOSED">CLOSED</option>
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value as any)}
            className="text-xs px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
          >
            <option value="ALL">All Priorities</option>
            <option value="URGENT">URGENT (2h SLA)</option>
            <option value="HIGH">HIGH (8h SLA)</option>
            <option value="MEDIUM">MEDIUM (24h SLA)</option>
            <option value="LOW">LOW (48h SLA)</option>
          </select>

          <button
            onClick={() => setFilterSlaBreached(!filterSlaBreached)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 ${
              filterSlaBreached
                ? 'bg-rose-600 text-white'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-rose-500'
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            <span>Breached Only</span>
          </button>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Support Ticket</span>
        </button>
      </div>

      {/* Tickets Table / List */}
      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-800/60 text-neutral-500 uppercase tracking-wider font-mono text-[10px] border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="px-4 py-3">Subject & Description</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SLA Countdown</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800/80">
              {filteredTickets.map((ticket) => {
                const isBreached = ticket.sla?.isBreached;
                const hoursRemaining = ticket.sla?.hoursRemaining;

                return (
                  <tr key={ticket.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition-colors">
                    <td className="px-4 py-3 max-w-sm">
                      <div className="font-bold text-neutral-900 dark:text-white leading-tight">
                        {ticket.subject}
                      </div>
                      {ticket.description && (
                        <div className="text-[11px] text-neutral-500 line-clamp-1 mt-0.5">
                          {ticket.description}
                        </div>
                      )}
                      <div className="text-[10px] text-neutral-400 font-mono mt-1">
                        By {ticket.creator_name || 'Customer'} • {new Date(ticket.created_at).toLocaleDateString()}
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap font-mono">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          ticket.priority === 'URGENT'
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                            : ticket.priority === 'HIGH'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                            : ticket.priority === 'MEDIUM'
                            ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400'
                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {ticket.priority}
                      </span>
                      {ticket.is_escalated && (
                        <span className="ml-1 text-[10px] text-rose-500 font-bold">▲ ESCALATED</span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap font-mono">
                      <select
                        value={ticket.status}
                        onChange={(e) => updateTicketStatus(ticket.id, e.target.value as TicketStatus)}
                        className="text-[11px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white px-2 py-1 rounded border-none outline-none"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                      {ticket.status === 'RESOLVED' || ticket.status === 'CLOSED' ? (
                        <span className="text-emerald-500 font-medium">✓ Settled</span>
                      ) : isBreached ? (
                        <span className="text-rose-600 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>BREACHED ({Math.abs(hoursRemaining || 0)}h over)</span>
                        </span>
                      ) : (
                        <span className="text-sky-600 dark:text-sky-400 font-medium flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{hoursRemaining}h remaining</span>
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right space-x-2">
                      <button
                        onClick={() => handleOpenConversation(ticket)}
                        className="px-2.5 py-1 rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Replies</span>
                      </button>

                      {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' && (
                        <button
                          onClick={() => escalateTicket(ticket.id)}
                          className="px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900 transition-colors font-medium"
                          title="Boost priority to urgent SLA"
                        >
                          Escalate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredTickets.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-neutral-400">
                    No support tickets match selected criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ticket Replies & Conversation Slide-out */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col h-[550px]">
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-800">
              <div>
                <h3 className="font-bold text-neutral-900 dark:text-white text-sm">
                  {selectedTicket.subject}
                </h3>
                <p className="text-[11px] text-neutral-500 font-mono mt-0.5">
                  Ticket #{selectedTicket.id.slice(0, 8)} • {selectedTicket.priority}
                </p>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                className="text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {/* Original ticket issue */}
              {selectedTicket.description && (
                <div className="p-3 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 text-neutral-800 dark:text-neutral-200">
                  <div className="font-bold text-[11px] text-neutral-500 mb-1">Issue Description</div>
                  {selectedTicket.description}
                </div>
              )}

              {/* Messages thread */}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-lg ${
                    m.is_internal
                      ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60'
                      : 'bg-neutral-50 dark:bg-neutral-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-neutral-400 font-mono mb-1">
                    <span>
                      {m.sender_name || 'Agent'} {m.is_internal && '(Internal Note)'}
                    </span>
                    <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="text-neutral-800 dark:text-neutral-200">{m.message}</div>
                </div>
              ))}

              {messages.length === 0 && (
                <div className="py-8 text-center text-[11px] text-neutral-400">
                  No replies yet. Send the first response below.
                </div>
              )}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendMessage} className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <label className="flex items-center gap-1.5 text-neutral-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                    className="rounded"
                  />
                  <span>Internal note (hidden from customer)</span>
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type support reply or update note..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={isSendingMessage}
                  className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Ticket Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-900 dark:text-white text-sm">New Support Ticket</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-neutral-400 hover:text-neutral-900 dark:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateTicketSubmit} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="e.g. Inquiry regarding Gurukul batch timetable"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none font-mono"
                >
                  <option value="URGENT">URGENT (2h SLA)</option>
                  <option value="HIGH">HIGH (8h SLA)</option>
                  <option value="MEDIUM">MEDIUM (24h SLA)</option>
                  <option value="LOW">LOW (48h SLA)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Detailed description of issue..."
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium disabled:opacity-50"
                >
                  {isCreating ? 'Creating...' : 'Create Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

