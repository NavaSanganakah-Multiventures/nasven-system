'use client';

import React, { useState } from 'react';
import {
  X,
  Phone,
  Mail,
  Building,
  MapPin,
  Calendar,
  Sparkles,
  Edit2,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { LeadStatus } from '@/lib/types';
import { AiCognitiveCore3D } from '../3d/ai-cognitive-core-3d';

export function ContactDetailDrawer() {
  const {
    activeContact,
    setActiveContact,
    setEditingContact,
    updateContactStatus,
    runAiAnalysis,
  } = useCrm();

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  if (!activeContact) return null;

  const handleRunAi = async () => {
    setIsAnalyzing(true);
    try {
      await runAiAnalysis(activeContact);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const cleanPhone = activeContact.phone.replace(/[^0-9]/g, '');
  const leadScore = activeContact.custom_fields.leadScore;
  const qualityTier = activeContact.custom_fields.qualityTier || (leadScore && leadScore >= 80 ? 'HOT' : 'WARM');

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-md h-full bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col justify-between overflow-y-auto">
        {/* Top Header */}
        <div>
          <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-neutral-900 dark:text-white">
                  {activeContact.first_name} {activeContact.last_name}
                </h2>
                <button
                  onClick={() => {
                    setEditingContact(activeContact);
                    setActiveContact(null);
                  }}
                  className="p-1 rounded text-neutral-400 hover:text-sky-500"
                  title="Edit Contact"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-neutral-500 font-mono mt-0.5">
                ID: {activeContact.id}
              </p>
            </div>
            <button
              onClick={() => setActiveContact(null)}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-4 text-xs">
            {/* Institution & Status Row */}
            <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-neutral-500 font-medium">Pipeline Stage</span>
                <select
                  value={activeContact.lead_status}
                  onChange={(e) =>
                    updateContactStatus(activeContact.id, e.target.value as LeadStatus)
                  }
                  className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white font-mono text-[11px] outline-none"
                >
                  <option value="NEW">NEW</option>
                  <option value="CONTACTED">CONTACTED</option>
                  <option value="QUALIFIED">QUALIFIED</option>
                  <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
                  <option value="CONVERTED">CONVERTED</option>
                  <option value="LOST">LOST</option>
                </select>
              </div>

              {Boolean(activeContact.custom_fields.institutionName) && (
                <div className="flex items-start gap-2 text-neutral-700 dark:text-neutral-300 mt-2 pt-2 border-t border-neutral-200 dark:border-neutral-700/60">
                  <Building className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                  <span className="font-medium text-neutral-900 dark:text-white">
                    {String(activeContact.custom_fields.institutionName)}
                  </span>
                </div>
              )}

              {Boolean(activeContact.custom_fields.city) && (
                <div className="flex items-center gap-2 text-neutral-500 mt-1.5">
                  <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                  <span>{String(activeContact.custom_fields.city)}</span>
                </div>
              )}
            </div>

            {/* Quick Actions Strip */}
            <div className="grid grid-cols-3 gap-2">
              <a
                href={`tel:${activeContact.phone}`}
                className="flex items-center justify-center gap-1.5 p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 hover:border-sky-500 text-neutral-700 dark:text-neutral-300 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-sky-500" />
                <span>Call</span>
              </a>
              <a
                href={`https://wa.me/${cleanPhone}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 hover:border-emerald-500 text-neutral-700 dark:text-neutral-300 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span>WhatsApp</span>
              </a>
              <a
                href={`mailto:${activeContact.email}`}
                className="flex items-center justify-center gap-1.5 p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 hover:border-indigo-500 text-neutral-700 dark:text-neutral-300 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-indigo-500" />
                <span>Email</span>
              </a>
            </div>

            {/* 3D AI Lead Scoring & Cognitive Core Engine */}
            <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-900/90 text-white space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-semibold text-xs text-sky-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Smart Lead Scoring Engine</span>
                </div>
                <button
                  onClick={handleRunAi}
                  disabled={isAnalyzing}
                  className="px-2.5 py-1 text-[11px] font-medium rounded bg-sky-600 hover:bg-sky-500 text-white transition-colors disabled:opacity-50"
                >
                  {isAnalyzing ? 'Analyzing...' : 'Run Analysis'}
                </button>
              </div>

              {/* 3D Interactive Core */}
              <AiCognitiveCore3D
                score={leadScore ?? 75}
                qualityTier={qualityTier}
                isAnalyzing={isAnalyzing}
              />

              {leadScore !== undefined && (
                <div className="space-y-2 pt-1 border-t border-neutral-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-400">Lead Score:</span>
                    <span className="font-mono tabular-nums font-bold text-white">
                      {leadScore} / 100
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-400">Quality Classification:</span>
                    <span
                      className={`font-mono text-xs font-bold ${
                        qualityTier === 'HOT'
                          ? 'text-emerald-400'
                          : qualityTier === 'WARM'
                          ? 'text-amber-400'
                          : 'text-neutral-400'
                      }`}
                    >
                      {qualityTier} LEAD
                    </span>
                  </div>

                  {Boolean(activeContact.custom_fields.recommendedNextStep) && (
                    <div className="p-2 rounded bg-neutral-950/70 border border-neutral-800 text-[11px] text-neutral-300 leading-relaxed">
                      <strong className="text-sky-400 block mb-0.5">Recommended Next Action:</strong>
                      {String(activeContact.custom_fields.recommendedNextStep)}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Custom Fields Breakdown */}
            <div className="space-y-2">
              <h3 className="font-semibold text-neutral-900 dark:text-white">
                Detailed Information & Notes
              </h3>
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
                <div className="p-2.5 flex justify-between">
                  <span className="text-neutral-500">Lead Source</span>
                  <span className="font-medium text-neutral-900 dark:text-white">
                    {String(activeContact.custom_fields.source || 'Direct Referral')}
                  </span>
                </div>
                {Boolean(activeContact.custom_fields.budget) && (
                  <div className="p-2.5 flex justify-between">
                    <span className="text-neutral-500">Budget</span>
                    <span className="font-mono text-neutral-900 dark:text-white">
                      {String(activeContact.custom_fields.budget)}
                    </span>
                  </div>
                )}
                {Boolean(activeContact.custom_fields.studentCount) && (
                  <div className="p-2.5 flex justify-between">
                    <span className="text-neutral-500">Student Capacity</span>
                    <span className="font-mono text-neutral-900 dark:text-white">
                      {String(activeContact.custom_fields.studentCount)}
                    </span>
                  </div>
                )}
                {Boolean(activeContact.custom_fields.notes) && (
                  <div className="p-2.5">
                    <span className="text-neutral-500 block mb-1">Notes</span>
                    <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {String(activeContact.custom_fields.notes)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer with Timestamps */}
        <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-[10px] text-neutral-500 font-mono flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Calendar className="w-3 h-3 text-neutral-400" />
            <span>Created: {new Date(activeContact.created_at).toLocaleDateString()}</span>
          </div>
          <span>Updated: {new Date(activeContact.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>
    </div>
  );
}
