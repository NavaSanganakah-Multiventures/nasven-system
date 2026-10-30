'use client';

import React, { useState } from 'react';
import { Plus, Edit2, Trash2, CheckCircle2, XCircle, Search } from 'lucide-react';
import { AdminPlan } from '@/lib/admin-api';

interface PlansManagementViewProps {
  plans: AdminPlan[];
  onCreatePlan: () => void;
  onEditPlan: (plan: AdminPlan) => void;
  onDeletePlan: (planId: string) => void;
}

export function PlansManagementView({
  plans,
  onCreatePlan,
  onEditPlan,
  onDeletePlan,
}: PlansManagementViewProps) {
  const [selectedScope, setSelectedScope] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredPlans = plans.filter((p) => {
    const matchesScope = selectedScope === 'ALL' || p.module_scope === selectedScope;
    const matchesQuery =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.slug.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesScope && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 font-serif">डायनेमिक मूल्य एवं सब्सक्रिप्शन योजनाएं</h2>
          <p className="text-xs text-slate-400">
            योजनाओं का शुल्क, सीमाएं (Quotas), और सुविधाएं बिना सर्वर रीस्टार्ट किए नियंत्रित करें।
          </p>
        </div>
        <button
          onClick={onCreatePlan}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>नई योजना बनाएं (New Plan)</span>
        </button>
      </div>

      {/* Scope Filter Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl w-full sm:w-auto">
          {['ALL', 'LMS', 'CRM', 'BOOKS', 'ALL_IN_ONE'].map((scope) => (
            <button
              key={scope}
              onClick={() => setSelectedScope(scope)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer ${
                selectedScope === scope
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {scope === 'ALL_IN_ONE' ? 'ALL IN ONE' : scope}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="योजना खोजें..."
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
          />
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredPlans.map((plan) => {
          const featureKeys = Object.entries(plan.features || {})
            .filter(([_, val]) => Boolean(val))
            .map(([k]) => k);

          return (
            <div
              key={plan.plan_id}
              className="p-5 rounded-2xl bg-[#080d1a] border border-slate-800/80 hover:border-slate-700 transition flex flex-col justify-between shadow-lg relative"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {plan.module_scope}
                      </span>
                      {plan.is_active ? (
                        <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
                          <CheckCircle2 className="w-3 h-3" /> सक्रिय
                        </span>
                      ) : (
                        <span className="text-[10px] text-rose-400 flex items-center gap-1 font-mono">
                          <XCircle className="w-3 h-3" /> निष्क्रिय
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-100 mt-2">{plan.name}</h3>
                    <p className="text-[11px] text-slate-400 font-mono">{plan.slug}</p>
                  </div>
                </div>

                <p className="text-xs text-slate-400 mb-4 line-clamp-2">
                  {plan.description || 'Enterprise grade suite plan for educational institutions.'}
                </p>

                {/* Price Display */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/60 mb-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-bold font-mono text-amber-400 tabular-nums">
                      ₹{Number(plan.price_monthly).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] text-slate-400">/माह</span>
                    <span className="text-slate-600 mx-1">·</span>
                    <span className="text-xs font-mono text-slate-300 tabular-nums">
                      ₹{Number(plan.price_yearly).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-slate-400">/वर्ष</span>
                  </div>
                </div>

                {/* Quotas & Limits */}
                <div className="space-y-1.5 text-xs text-slate-300 mb-4 pb-4 border-b border-slate-800/60">
                  <div className="flex justify-between">
                    <span className="text-slate-400">अधिकतम छात्र:</span>
                    <span className="font-mono font-semibold text-slate-200">
                      {plan.max_students === -1 ? 'असीमित (Unlimited)' : plan.max_students}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">अधिकतम कोर्सेज:</span>
                    <span className="font-mono font-semibold text-slate-200">
                      {plan.max_courses === -1 ? 'असीमित (Unlimited)' : plan.max_courses}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">स्टोरेज कोटा:</span>
                    <span className="font-mono font-semibold text-slate-200">
                      {(plan.max_storage_mb / 1024).toFixed(1)} GB
                    </span>
                  </div>
                </div>

                {/* Features Badges */}
                <div className="space-y-1 mb-5">
                  <p className="text-[10px] text-slate-400 font-mono">सक्रिय सुविधाएं ({featureKeys.length}):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {featureKeys.slice(0, 4).map((f) => (
                      <span
                        key={f}
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-mono"
                      >
                        {f.replace(/_/g, ' ')}
                      </span>
                    ))}
                    {featureKeys.length > 4 && (
                      <span className="text-[10px] px-1.5 py-0.5 text-amber-500 font-mono">
                        +{featureKeys.length - 4} और
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                <button
                  onClick={() => onEditPlan(plan)}
                  className="flex-1 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>संपादित करें</span>
                </button>
                <button
                  onClick={() => onDeletePlan(plan.plan_id)}
                  title="योजना निष्क्रिय करें"
                  className="p-2 rounded-lg bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-800/50 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
