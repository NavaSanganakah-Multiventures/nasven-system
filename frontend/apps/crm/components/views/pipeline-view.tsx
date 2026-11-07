'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Phone,
  Mail,
  Sparkles,
  Eye,
  Filter,
  DollarSign,
  TrendingUp,
  Award,
  Calendar,
  Trash2,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { Contact, LeadStatus, Deal, DealStage } from '@/lib/types';

const LEAD_STAGE_CONFIG: {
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

const DEAL_STAGE_CONFIG: {
  stage: DealStage;
  label: string;
  dotColor: string;
  headerBorder: string;
}[] = [
  { stage: 'QUALIFICATION', label: 'Qualification', dotColor: 'bg-sky-500', headerBorder: 'border-t-2 border-t-sky-500' },
  { stage: 'PROPOSAL', label: 'Proposal', dotColor: 'bg-indigo-500', headerBorder: 'border-t-2 border-t-indigo-500' },
  { stage: 'NEGOTIATION', label: 'Negotiation', dotColor: 'bg-amber-500', headerBorder: 'border-t-2 border-t-amber-500' },
  { stage: 'CLOSED_WON', label: 'Closed Won', dotColor: 'bg-emerald-500', headerBorder: 'border-t-2 border-t-emerald-500' },
  { stage: 'CLOSED_LOST', label: 'Closed Lost', dotColor: 'bg-neutral-500', headerBorder: 'border-t-2 border-t-neutral-500' },
];

export function PipelineView() {
  const {
    contacts,
    deals,
    dealSummary,
    updateContactStatus,
    updateDealStage,
    deleteDeal,
    setActiveContact,
    setEditingDeal,
    setIsCreateModalOpen,
    setIsCreateDealModalOpen,
    stats,
  } = useCrm();

  const [pipelineMode, setPipelineMode] = useState<'deals' | 'leads'>('deals');
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [filterCity, setFilterCity] = useState<string>('ALL');

  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => {
      if (filterCity !== 'ALL' && c.custom_fields.city !== filterCity) {
        return false;
      }
      return true;
    });
  }, [contacts, filterCity]);

  const uniqueCities = useMemo(() => {
    return Array.from(
      new Set(contacts.map((c) => c.custom_fields.city).filter(Boolean))
    );
  }, [contacts]);

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id);
    setDraggedItemId(id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleLeadDrop = async (e: React.DragEvent, targetStatus: LeadStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedItemId;
    if (id) {
      await updateContactStatus(id, targetStatus);
    }
    setDraggedItemId(null);
  };

  const handleDealDrop = async (e: React.DragEvent, targetStage: DealStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedItemId;
    if (id) {
      await updateDealStage(id, targetStage);
    }
    setDraggedItemId(null);
  };

  const formatInr = (num: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(num);
  };

  return (
    <div className="space-y-4">
      {/* Pipeline Navigation & High-Level Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
        {/* View Switcher: Deals (Financial Valuation) vs Leads (Inquiries) */}
        <div className="flex items-center gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-800/80 rounded-lg">
          <button
            onClick={() => setPipelineMode('deals')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              pipelineMode === 'deals'
                ? 'bg-white dark:bg-neutral-900 text-sky-600 dark:text-sky-400 shadow-xs'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Deals Kanban (₹ Valuation)</span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
              {deals.length}
            </span>
          </button>

          <button
            onClick={() => setPipelineMode('leads')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              pipelineMode === 'leads'
                ? 'bg-white dark:bg-neutral-900 text-purple-600 dark:text-purple-400 shadow-xs'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Leads Funnel (AI Scoring)</span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300">
              {contacts.length}
            </span>
          </button>
        </div>

        {/* Action Buttons & Filter */}
        <div className="flex items-center gap-2">
          {pipelineMode === 'leads' ? (
            <>
              <div className="flex items-center gap-1.5 text-xs text-neutral-500 mr-2">
                <Filter className="w-3.5 h-3.5" />
                <select
                  value={filterCity}
                  onChange={(e) => setFilterCity(e.target.value)}
                  className="text-xs px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
                >
                  <option value="ALL">All Cities ({contacts.length})</option>
                  {uniqueCities.map((city) => (
                    <option key={String(city)} value={String(city)}>
                      {String(city)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Lead</span>
              </button>
            </>
          ) : (
            <>
              {/* Financial Snapshot Badges */}
              <div className="hidden lg:flex items-center gap-4 text-xs font-mono mr-2">
                <div className="text-neutral-500">
                  Pipeline: <span className="font-bold text-neutral-900 dark:text-white">{formatInr(stats.totalPipelineValue)}</span>
                </div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  Won: <span className="font-bold">{formatInr(dealSummary?.wonValue || 0)}</span> ({dealSummary?.winRate || 0}%)
                </div>
              </div>
              <button
                onClick={() => setIsCreateDealModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Sales Deal</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DEALS PIPELINE VIEW (Monetary Valuation & Stages)                     */}
      {/* ===================================================================== */}
      {pipelineMode === 'deals' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 items-start">
          {DEAL_STAGE_CONFIG.map((col) => {
            const colDeals = deals.filter((d) => d.pipeline_stage === col.stage);
            const colTotal = colDeals.reduce((sum, d) => sum + Number(d.amount || 0), 0);

            return (
              <div
                key={col.stage}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDealDrop(e, col.stage)}
                className={`rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/60 p-3 min-h-[560px] flex flex-col justify-between ${col.headerBorder}`}
              >
                <div>
                  {/* Column Header */}
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-neutral-200 dark:border-neutral-800">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                      <span className="text-xs font-bold text-neutral-900 dark:text-white">
                        {col.label}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-neutral-500 font-semibold px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800">
                      {colDeals.length}
                    </span>
                  </div>

                  {/* Stage Monetary Subtotal */}
                  <div className="text-[11px] font-mono text-neutral-500 mb-2.5 flex items-center justify-between px-1">
                    <span>Subtotal:</span>
                    <span className="font-bold text-neutral-900 dark:text-neutral-200">
                      {formatInr(colTotal)}
                    </span>
                  </div>

                  {/* Deals Cards List */}
                  <div className="space-y-2.5">
                    {colDeals.map((deal) => (
                      <div
                        key={deal.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, deal.id)}
                        className="group p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs hover:border-sky-500/50 hover:shadow-md transition-all cursor-grab active:cursor-grabbing text-xs space-y-2"
                      >
                        {/* Title & Valuation */}
                        <div className="flex items-start justify-between gap-1">
                          <h4
                            onClick={() => setEditingDeal(deal)}
                            className="font-bold text-neutral-900 dark:text-white leading-tight cursor-pointer hover:text-sky-500 transition-colors"
                          >
                            {deal.title}
                          </h4>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => setEditingDeal(deal)}
                              className="p-1 rounded text-neutral-400 hover:text-sky-500"
                              title="Edit Deal"
                            >
                              <Layers className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => deleteDeal(deal.id)}
                              className="p-1 rounded text-neutral-400 hover:text-rose-500"
                              title="Delete Deal"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {/* Amount & Probability Badge */}
                        <div className="flex items-center justify-between pt-1 font-mono">
                          <span className="text-sm font-bold text-sky-600 dark:text-sky-400">
                            {formatInr(Number(deal.amount || 0))}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold">
                            {deal.probability}% Prob
                          </span>
                        </div>

                        {/* Associated Contact & Institution */}
                        {(deal.contact_first_name || deal.notes) && (
                          <div className="text-[11px] text-neutral-500 space-y-0.5 border-t border-neutral-100 dark:border-neutral-800/80 pt-1.5">
                            {deal.contact_first_name && (
                              <div className="flex items-center gap-1 font-medium text-neutral-700 dark:text-neutral-300">
                                <span>{deal.contact_first_name} {deal.contact_last_name || ''}</span>
                              </div>
                            )}
                            {deal.notes && (
                              <p className="line-clamp-1 italic text-neutral-400">
                                {deal.notes}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Footer: Close Date & Stage Advancement */}
                        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-[11px] text-neutral-400">
                          {deal.expected_close_date ? (
                            <span className="flex items-center gap-1 font-mono text-[10px]">
                              <Calendar className="w-3 h-3 text-neutral-400" />
                              {deal.expected_close_date}
                            </span>
                          ) : (
                            <span className="text-[10px] text-neutral-400 font-mono">Rolling</span>
                          )}

                          {/* Fast Stage Select */}
                          <select
                            value={deal.pipeline_stage}
                            onChange={(e) => updateDealStage(deal.id, e.target.value as DealStage)}
                            className="text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 rounded px-1.5 py-0.5 border-none outline-none font-mono"
                          >
                            <option value="QUALIFICATION">QUALIFY</option>
                            <option value="PROPOSAL">PROPOSAL</option>
                            <option value="NEGOTIATION">NEGOTIATE</option>
                            <option value="CLOSED_WON">WON</option>
                            <option value="CLOSED_LOST">LOST</option>
                          </select>
                        </div>
                      </div>
                    ))}

                    {colDeals.length === 0 && (
                      <div className="py-10 text-center text-[11px] text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-800 rounded-lg">
                        Drop deals here
                      </div>
                    )}
                  </div>
                </div>

                {/* Column Footer: Add deal button */}
                <button
                  onClick={() => setIsCreateDealModalOpen(true)}
                  className="w-full mt-3 py-1.5 text-[11px] text-neutral-400 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center gap-1 hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 rounded-lg transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Deal</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* LEADS PIPELINE VIEW (AI Scoring & Status)                             */}
      {/* ===================================================================== */}
      {pipelineMode === 'leads' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 items-start">
          {LEAD_STAGE_CONFIG.map((stage) => {
            const stageContacts = filteredContacts.filter((c) => c.lead_status === stage.status);

            return (
              <div
                key={stage.status}
                onDragOver={handleDragOver}
                onDrop={(e) => handleLeadDrop(e, stage.status)}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/60 p-2.5 min-h-[550px] flex flex-col justify-between"
              >
                <div>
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

                          <div className="flex items-center justify-between text-[11px] text-neutral-500">
                            <span>{String(contact.custom_fields.city || 'MP')}</span>
                            {score !== undefined && (
                              <span
                                className={`font-mono tabular-nums font-semibold ${
                                  tier === 'HOT' || score >= 80 ? 'text-emerald-500' : 'text-sky-500'
                                }`}
                              >
                                ★ {score} AI
                              </span>
                            )}
                          </div>

                          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-neutral-400">
                              {contact.phone && (
                                <a href={`tel:${contact.phone}`} title={contact.phone} className="hover:text-sky-500">
                                  <Phone className="w-3 h-3" />
                                </a>
                              )}
                              {contact.email && (
                                <a href={`mailto:${contact.email}`} title={contact.email} className="hover:text-indigo-500">
                                  <Mail className="w-3 h-3" />
                                </a>
                              )}
                            </div>

                            <select
                              value={contact.lead_status}
                              onChange={(e) => updateContactStatus(contact.id, e.target.value as LeadStatus)}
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
                      );
                    })}

                    {stageContacts.length === 0 && (
                      <div className="py-8 text-center text-[11px] text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-800 rounded-lg">
                        Drop leads here
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="w-full mt-2 py-1 text-[11px] text-neutral-400 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center gap-1 hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 rounded transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Lead</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
