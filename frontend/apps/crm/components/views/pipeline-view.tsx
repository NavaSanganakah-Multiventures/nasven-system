'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Phone,
  Mail,
  Building,
  Sparkles,
  ChevronRight,
  Eye,
  Filter,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { Contact, LeadStatus } from '@/lib/types';

const STAGE_CONFIG: {
  status: LeadStatus;
  label: string;
  dotColor: string;
}[] = [
  { status: 'NEW', label: 'New Leads', dotColor: 'bg-sky-500' },
  { status: 'CONTACTED', label: 'Contacted', dotColor: 'bg-amber-500' },
  { status: 'QUALIFIED', label: 'Qualified (Hot)', dotColor: 'bg-purple-500' },
  { status: 'PROPOSAL_SENT', label: 'Proposal Sent', dotColor: 'bg-indigo-500' },
  { status: 'CONVERTED', label: 'Converted Won', dotColor: 'bg-emerald-500' },
  { status: 'LOST', label: 'Closed Lost', dotColor: 'bg-neutral-500' },
];

export function PipelineView() {
  const {
    contacts,
    updateContactStatus,
    setActiveContact,
    setIsCreateModalOpen,
  } = useCrm();

  const [draggedContactId, setDraggedContactId] = useState<string | null>(null);
  const [filterCity, setFilterCity] = useState<string>('ALL');

  // ⚡ Bolt Optimization: Memoize contact filtering for pipeline to prevent redundant processing
  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => {
      if (filterCity !== 'ALL' && c.custom_fields.city !== filterCity) {
        return false;
      }
      return true;
    });
  }, [contacts, filterCity]);

  // ⚡ Bolt Optimization: Memoize unique cities array generation to prevent recreating it each render
  const uniqueCities = useMemo(() => {
    return Array.from(
      new Set(contacts.map((c) => c.custom_fields.city).filter(Boolean))
    );
  }, [contacts]);

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id);
    setDraggedContactId(id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetStatus: LeadStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedContactId;
    if (id) {
      await updateContactStatus(id, targetStatus);
    }
    setDraggedContactId(null);
  };

  return (
    <div className="space-y-4">
      {/* Top Filter and Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter City:</span>
          </div>
          <select
            value={filterCity}
            onChange={(e) => setFilterCity(e.target.value)}
            className="text-xs px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
          >
            <option value="ALL">All Cities ({contacts.length})</option>
            {uniqueCities.map((city) => (
              <option key={String(city)} value={String(city)}>
                {String(city)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-400 font-mono">
            Drag cards between columns or click arrows to move
          </span>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* Kanban Board Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 items-start">
        {STAGE_CONFIG.map((stage) => {
          const stageContacts = filteredContacts.filter(
            (c) => c.lead_status === stage.status
          );

          return (
            <div
              key={stage.status}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage.status)}
              className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/60 p-2.5 min-h-[550px] flex flex-col justify-between"
            >
              <div>
                {/* Column Header */}
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${stage.dotColor}`} />
                    <span className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                      {stage.label}
                    </span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-neutral-500 font-semibold px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800">
                    {stageContacts.length}
                  </span>
                </div>

                {/* Cards List */}
                <div className="space-y-2">
                  {stageContacts.map((contact) => {
                    const score = contact.custom_fields.leadScore;
                    const tier = contact.custom_fields.qualityTier;

                    return (
                      <div
                        key={contact.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, contact.id)}
                        className="group p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs hover:border-sky-500/50 hover:shadow-md transition-all cursor-grab active:cursor-grabbing text-xs space-y-2"
                      >
                        {/* Name & Quick View */}
                        <div className="flex items-start justify-between gap-1">
                          <div>
                            <div className="font-bold text-neutral-900 dark:text-white leading-tight">
                              {contact.first_name} {contact.last_name}
                            </div>
                            {contact.custom_fields.institutionName && (
                              <div className="text-[11px] text-neutral-500 font-medium line-clamp-1 mt-0.5">
                                {String(contact.custom_fields.institutionName)}
                              </div>
                            )}
                          </div>
                          <button
                            onClick={() => setActiveContact(contact)}
                            className="p-1 rounded text-neutral-400 hover:text-sky-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Open Detail Drawer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Location and Score */}
                        <div className="flex items-center justify-between text-[11px] text-neutral-500">
                          <span>{String(contact.custom_fields.city || 'MP')}</span>
                          {score !== undefined && (
                            <span
                              className={`font-mono tabular-nums font-semibold ${
                                tier === 'HOT' || score >= 80
                                  ? 'text-emerald-500'
                                  : 'text-sky-500'
                              }`}
                            >
                              ★ {score} AI
                            </span>
                          )}
                        </div>

                        {/* Communication direct links */}
                        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-neutral-400">
                            {contact.phone && (
                              <a
                                href={`tel:${contact.phone}`}
                                title={contact.phone}
                                className="hover:text-sky-500"
                              >
                                <Phone className="w-3 h-3" />
                              </a>
                            )}
                            {contact.email && (
                              <a
                                href={`mailto:${contact.email}`}
                                title={contact.email}
                                className="hover:text-indigo-500"
                              >
                                <Mail className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          {/* Quick 1-click stage advancement */}
                          <div className="flex items-center gap-1">
                            <select
                              value={contact.lead_status}
                              onChange={(e) =>
                                updateContactStatus(contact.id, e.target.value as LeadStatus)
                              }
                              className="text-[10px] bg-neutral-100 dark:bg-neutral-800 rounded px-1.5 py-0.5 border-none outline-none font-mono"
                            >
                              <option value="NEW">NEW</option>
                              <option value="CONTACTED">CONTACTED</option>
                              <option value="QUALIFIED">QUALIFIED</option>
                              <option value="PROPOSAL_SENT">PROPOSAL</option>
                              <option value="CONVERTED">CONVERTED</option>
                              <option value="LOST">LOST</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {stageContacts.length === 0 && (
                    <div className="py-8 text-center text-[11px] text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-800 rounded-lg">
                      Drop leads here
                    </div>
                  )}
                </div>
              </div>

              {/* Column Footer */}
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="w-full mt-2 py-1 text-[11px] text-neutral-400 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center gap-1 hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 rounded transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Add Card</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
