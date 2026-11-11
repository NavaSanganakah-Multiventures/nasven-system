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
  Receipt,
  GraduationCap,
  LifeBuoy,
  GitPullRequest,
  CheckCircle2,
  Clock,
  Layers,
  MessageCircle,
  ExternalLink,
  Volume2,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { LeadStatus } from '@/lib/types';
import { apiClient } from '@/lib/api-client';
import { AiCognitiveCore3D } from '../3d/ai-cognitive-core-3d';

function formatInr(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val);
}

export function ContactDetailDrawer() {
  const {
    activeContact,
    setActiveContact,
    setEditingContact,
    updateContactStatus,
    runAiAnalysis,
    profile360,
    isLoadingProfile360,
    activities,
    isLoadingActivities,
    loadActivities,
    createActivity,
  } = useCrm();

  const [drawerTab, setDrawerTab] = useState<'profile' | 'mesh' | 'activities'>('profile');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [commsLoading, setCommsLoading] = useState<'call' | 'bridge-call' | 'sms' | 'whatsapp' | null>(null);
  const [commsNotice, setCommsNotice] = useState<string | null>(null);
  const [activityTitle, setActivityTitle] = useState('');
  const [activityDesc, setActivityDesc] = useState('');
  const [activityType, setActivityType] = useState('NOTE');
  const [isSubmittingActivity, setIsSubmittingActivity] = useState(false);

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

  const handleBridgeCall = async () => {
    setCommsLoading('bridge-call');
    setCommsNotice(null);
    try {
      const res = await apiClient.bridgeCallContact(
        activeContact.id,
        undefined,
        `Connecting counselor with lead ${activeContact.first_name}`
      );
      if (res.success) {
        setCommsNotice('Two-Legged Bridge Call initiated via Plivo! Dialing your counselor line.');
        if (activeContact) loadActivities(activeContact.id);
      } else {
        setCommsNotice(`Bridge Call failed: ${res.message || 'Check Plivo extension setup'}`);
      }
    } catch (err: any) {
      setCommsNotice(`Error: ${err.message}`);
    } finally {
      setCommsLoading(null);
    }
  };

  const handleCloudWhatsApp = async () => {
    setCommsLoading('whatsapp');
    setCommsNotice(null);
    try {
      const res = await apiClient.sendWhatsApp(
        activeContact.id,
        `Namaste ${activeContact.first_name} ji! Thank you for reaching out to NAVASANGANAKAH.`
      );
      if (res.success) {
        setCommsNotice('WhatsApp message sent via Cloud API extension!');
        if (activeContact) loadActivities(activeContact.id);
      } else {
        window.open(`https://wa.me/${cleanPhone}`, '_blank');
      }
    } catch {
      window.open(`https://wa.me/${cleanPhone}`, '_blank');
    } finally {
      setCommsLoading(null);
    }
  };

  const handleAddActivity = async () => {
    if (!activityTitle.trim() || !activeContact) return;
    setIsSubmittingActivity(true);
    try {
      await createActivity(activeContact.id, {
        title: activityTitle.trim(),
        description: activityDesc.trim() || undefined,
        activityType,
      });
      setActivityTitle('');
      setActivityDesc('');
    } finally {
      setIsSubmittingActivity(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-lg h-full bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col justify-between overflow-y-auto">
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

          {/* Navigation Tabs Strip */}
          <div className="flex border-b border-neutral-200 dark:border-neutral-800 px-4 bg-neutral-50/50 dark:bg-neutral-900/50 text-xs font-medium">
            <button
              onClick={() => setDrawerTab('profile')}
              className={`py-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
                drawerTab === 'profile'
                  ? 'border-sky-500 text-sky-600 dark:text-sky-400 font-bold'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Profile & AI Score</span>
            </button>
            <button
              onClick={() => setDrawerTab('mesh')}
              className={`py-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
                drawerTab === 'mesh'
                  ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 font-bold'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>360° Data Mesh (Rule 09)</span>
              {Boolean(profile360?.metrics?.outstandingBalance) && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              )}
            </button>
            <button
              onClick={() => setDrawerTab('activities')}
              className={`py-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
                drawerTab === 'activities'
                  ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Activities & Timeline</span>
              {activities.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-800 text-[10px] font-mono">
                  {activities.length}
                </span>
              )}
            </button>
          </div>

          <div className="p-4 space-y-4 text-xs">
            {/* ============================================================= */}
            {/* TAB 1: PROFILE & AI SCORING                                   */}
            {/* ============================================================= */}
            {drawerTab === 'profile' && (
              <>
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

                {/* Quick Actions Strip (Marketplace Telephony & WhatsApp Extensions) */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      onClick={handleBridgeCall}
                      disabled={commsLoading !== null}
                      title="Two-Legged Bridge Call via Plivo"
                      className="flex flex-col items-center justify-center gap-1 p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 hover:border-sky-500 text-neutral-700 dark:text-neutral-300 transition-colors disabled:opacity-50 cursor-pointer text-center"
                    >
                      <Phone className="w-3.5 h-3.5 text-sky-500" />
                      <span className="text-[10px]">{commsLoading === 'bridge-call' ? 'Dialing...' : 'Bridge Call'}</span>
                    </button>
                    <button
                      onClick={handleCloudWhatsApp}
                      disabled={commsLoading !== null}
                      title="WhatsApp via Cloud API"
                      className="flex flex-col items-center justify-center gap-1 p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 hover:border-emerald-500 text-neutral-700 dark:text-neutral-300 transition-colors disabled:opacity-50 cursor-pointer text-center"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-[10px]">{commsLoading === 'whatsapp' ? 'Sending...' : 'WhatsApp'}</span>
                    </button>
                    <a
                      href={`mailto:${activeContact.email}`}
                      title="Direct Email"
                      className="flex flex-col items-center justify-center gap-1 p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 hover:border-indigo-500 text-neutral-700 dark:text-neutral-300 transition-colors text-center"
                    >
                      <Mail className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="text-[10px]">Email</span>
                    </a>
                  </div>
                  {commsNotice && (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between">
                      <span>{commsNotice}</span>
                      <button onClick={() => setCommsNotice(null)} className="text-neutral-400 hover:text-neutral-200 ml-1 text-xs">×</button>
                    </div>
                  )}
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
              </>
            )}

            {/* ============================================================= */}
            {/* TAB 2: SOVEREIGN 360° DATA MESH (RULE 09)                     */}
            {/* ============================================================= */}
            {drawerTab === 'mesh' && (
              <div className="space-y-4">
                {isLoadingProfile360 && (
                  <div className="py-10 text-center font-mono text-neutral-500">
                    Aggregating Books, LMS, Desk & CRM Data Mesh...
                  </div>
                )}

                {!isLoadingProfile360 && (
                  <>
                    {/* Financial KPI Banner */}
                    <div className="grid grid-cols-3 gap-2 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-center">
                      <div>
                        <div className="text-[10px] text-neutral-500">Total Billed</div>
                        <div className="text-xs font-bold font-mono text-neutral-900 dark:text-white mt-0.5">
                          {formatInr(profile360?.metrics?.totalBilled || 0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-neutral-500">Total Paid</div>
                        <div className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {formatInr(profile360?.metrics?.totalPaid || 0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-neutral-500">Outstanding</div>
                        <div className={`text-xs font-bold font-mono mt-0.5 ${
                          (profile360?.metrics?.outstandingBalance || 0) > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-neutral-400'
                        }`}>
                          {formatInr(profile360?.metrics?.outstandingBalance || 0)}
                        </div>
                      </div>
                    </div>

                    {/* Books Invoices List */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white">
                          <Receipt className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Books Invoices ({profile360?.books?.invoices?.length || 0})</span>
                        </div>
                        <a
                          href={`https://books.nasven.com/invoices/new?customerName=${encodeURIComponent([activeContact.first_name, activeContact.last_name].filter(Boolean).join(' '))}&contactId=${encodeURIComponent(activeContact.id)}&customerEmail=${encodeURIComponent(activeContact.email || '')}&customerPhone=${encodeURIComponent(activeContact.phone || '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-indigo-500 hover:text-indigo-400 font-semibold flex items-center gap-1"
                        >
                          + Create Invoice
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                      <div className="space-y-1.5">
                        {(profile360?.books?.invoices || []).map((inv) => (
                          <div
                            key={inv.id}
                            className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between group hover:border-indigo-500/40 transition-colors"
                          >
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-neutral-900 dark:text-white text-[11px]">
                                  {inv.invoice_number}
                                </span>
                                <a
                                  href={`https://books.nasven.com/invoices/${inv.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-neutral-400 hover:text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                  title="Open in Books"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                              <div className="text-[10px] text-neutral-500">
                                Due: {inv.due_date || 'On Receipt'} · Module: {inv.source_module || 'MANUAL'}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono font-bold text-neutral-900 dark:text-white">
                                {formatInr(Number(inv.total_amount))}
                              </div>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${
                                inv.status === 'PAID'
                                  ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400'
                              }`}>
                                {inv.status}
                              </span>
                            </div>
                          </div>
                        ))}
                        {(!profile360?.books?.invoices || profile360.books.invoices.length === 0) && (
                          <div className="p-3 text-center text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg text-[11px]">
                            No billing records in Books
                          </div>
                        )}
                      </div>
                    </div>

                    {/* LMS Academic Enrollments */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white">
                        <GraduationCap className="w-3.5 h-3.5 text-sky-500" />
                        <span>LMS Academics ({profile360?.lms?.enrollments?.length || 0})</span>
                      </div>
                      <div className="space-y-1.5">
                        {(profile360?.lms?.enrollments || []).map((enr, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium text-neutral-900 dark:text-white text-[11px]">
                                {enr.batch_name}
                              </div>
                              <div className="text-[10px] text-neutral-500">
                                Level: {enr.grade_level || 'General'} · Enrolled: {new Date(enr.enrolled_date).toLocaleDateString()}
                              </div>
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950 text-sky-600 font-mono">
                              {enr.is_active ? 'ACTIVE' : 'INACTIVE'}
                            </span>
                          </div>
                        ))}
                        {(!profile360?.lms?.enrollments || profile360.lms.enrollments.length === 0) && (
                          <div className="p-3 text-center text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg text-[11px]">
                            No LMS course enrollments
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Desk Tickets */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white">
                        <LifeBuoy className="w-3.5 h-3.5 text-amber-500" />
                        <span>Desk Support Tickets ({profile360?.desk?.tickets?.length || 0})</span>
                      </div>
                      <div className="space-y-1.5">
                        {(profile360?.desk?.tickets || []).map((tkt) => (
                          <div
                            key={tkt.id}
                            className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium text-neutral-900 dark:text-white text-[11px]">
                                {tkt.subject}
                              </div>
                              <div className="text-[10px] text-neutral-500 font-mono">
                                Priority: {tkt.priority}
                              </div>
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-mono">
                              {tkt.status}
                            </span>
                          </div>
                        ))}
                        {(!profile360?.desk?.tickets || profile360.desk.tickets.length === 0) && (
                          <div className="p-3 text-center text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg text-[11px]">
                            No support tickets logged
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Linked Deals */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white">
                        <GitPullRequest className="w-3.5 h-3.5 text-purple-500" />
                        <span>CRM Deals ({profile360?.crm?.deals?.length || 0})</span>
                      </div>
                      <div className="space-y-1.5">
                        {(profile360?.crm?.deals || []).map((dl) => (
                          <div
                            key={dl.id}
                            className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium text-neutral-900 dark:text-white text-[11px]">
                                {dl.title}
                              </div>
                              <div className="text-[10px] text-neutral-500 font-mono">
                                Stage: {dl.stage}
                              </div>
                            </div>
                            <div className="font-mono font-bold text-sky-600 dark:text-sky-400">
                              {formatInr(Number(dl.amount))}
                            </div>
                          </div>
                        ))}
                        {(!profile360?.crm?.deals || profile360.crm.deals.length === 0) && (
                          <div className="p-3 text-center text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg text-[11px]">
                            No deals associated with this contact
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Communications & Voice Call Recordings */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white">
                        <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Communications & Call Recordings ({profile360?.comms?.logs?.length || 0})</span>
                      </div>
                      <div className="space-y-2">
                        {(profile360?.comms?.logs || []).map((comm) => (
                          <div
                            key={comm.id}
                            className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                                  comm.channel === 'VOICE_CALL'
                                    ? 'bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400'
                                    : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                                }`}>
                                  {comm.channel} · {comm.direction}
                                </span>
                                <span className="text-[10px] text-neutral-400 font-mono">
                                  {new Date(comm.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-neutral-500">
                                {comm.status}
                                {comm.duration_seconds ? ` · ${comm.duration_seconds}s` : ''}
                              </span>
                            </div>

                            {comm.recording_url && (
                              <div className="pt-1">
                                <div className="text-[10px] text-neutral-500 mb-1 flex items-center gap-1">
                                  <Volume2 className="w-3 h-3 text-emerald-500" />
                                  <span>Voice Call Recording Playback</span>
                                </div>
                                <audio
                                  controls
                                  preload="none"
                                  src={comm.recording_url}
                                  className="w-full h-8 rounded border border-neutral-200 dark:border-neutral-800"
                                />
                              </div>
                            )}
                          </div>
                        ))}
                        {(!profile360?.comms?.logs || profile360.comms.logs.length === 0) && (
                          <div className="p-3 text-center text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg text-[11px]">
                            No calls or messages logged yet
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 3: ACTIVITIES & INTERACTION TIMELINE                      */}
            {/* ============================================================= */}
            {drawerTab === 'activities' && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 space-y-2">
                  <div className="font-semibold text-neutral-900 dark:text-white">Log Interaction / Note</div>
                  <div className="flex gap-2">
                    <select
                      value={activityType}
                      onChange={(e) => setActivityType(e.target.value)}
                      className="px-2 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                    >
                      <option value="NOTE">Note</option>
                      <option value="CALL">Call</option>
                      <option value="MEETING">Meeting</option>
                      <option value="WHATSAPP">WhatsApp</option>
                      <option value="EMAIL">Email</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Title (e.g. Admission consultation)..."
                      value={activityTitle}
                      onChange={(e) => setActivityTitle(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                    />
                  </div>
                  <textarea
                    placeholder="Details or conversation summary..."
                    value={activityDesc}
                    onChange={(e) => setActivityDesc(e.target.value)}
                    rows={2}
                    className="w-full px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      onClick={handleAddActivity}
                      disabled={!activityTitle.trim() || isSubmittingActivity}
                      className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmittingActivity ? 'Saving...' : 'Add Activity'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {isLoadingActivities ? (
                    <div className="text-center py-4 text-neutral-400">Loading timeline...</div>
                  ) : activities.length === 0 ? (
                    <div className="text-center py-6 text-neutral-400">No interaction history recorded yet.</div>
                  ) : (
                    activities.map((act) => (
                      <div key={act.id} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">{act.title}</span>
                          <span className="text-[10px] text-neutral-400 font-mono">
                            {new Date(act.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </div>
                        {act.description && (
                          <p className="text-neutral-600 dark:text-neutral-400 text-xs">{act.description}</p>
                        )}
                        <div className="flex items-center gap-2 text-[10px] text-neutral-400 pt-1">
                          <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-mono text-sky-500">{act.activity_type}</span>
                          {act.user_name && <span>by {act.user_name}</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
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
