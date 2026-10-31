'use client';

import React, { useState } from 'react';
import { Search, Building2, CheckCircle, ShieldAlert, Award, Plus } from 'lucide-react';
import { AdminTenant, AdminPlan } from '@/lib/admin-api';

interface TenantsManagementViewProps {
  tenants: AdminTenant[];
  plans: AdminPlan[];
  onAssignPlan: (tenant: AdminTenant) => void;
  onCreateTenant: () => void;
}

export function TenantsManagementView({
  tenants,
  plans,
  onAssignPlan,
  onCreateTenant,
}: TenantsManagementViewProps) {
  const [search, setSearch] = useState('');

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.slug.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 font-serif">पंजीकृत संस्थाएं एवं गुरुकुल (Tenants)</h2>
          <p className="text-xs text-slate-400">
            विभिन्न संस्थाओं के लाइसेंस, सक्रिय सब्सक्रिप्शन, और संस्थागत स्तर का प्रबंधन करें।
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onCreateTenant}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-2 transition shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            नई संस्था
          </button>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="संस्था या स्लग खोजें..."
              className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
            />
          </div>
        </div>
      </div>

      {/* Tenants Table */}
      <div className="rounded-2xl bg-[#080d1a] border border-slate-800/80 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-mono text-slate-400">
              <tr>
                <th className="py-3.5 px-4 font-semibold">संस्था का नाम (Organization)</th>
                <th className="py-3.5 px-4 font-semibold">प्रकार (Type)</th>
                <th className="py-3.5 px-4 font-semibold">आवंटित योजना (Active Plan)</th>
                <th className="py-3.5 px-4 font-semibold">स्थिति (Status)</th>
                <th className="py-3.5 px-4 font-semibold">पंजीकरण तिथि</th>
                <th className="py-3.5 px-4 font-semibold text-right">कार्य (Action)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 font-mono text-xs">
                    कोई संस्था नहीं मिली।
                  </td>
                </tr>
              ) : (
                filteredTenants.map((tenant) => {
                  const assignedPlan = plans.find((p) => p.plan_id === tenant.plan_id);

                  return (
                    <tr key={tenant.id} className="hover:bg-slate-900/40 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-100">{tenant.name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{tenant.slug}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                          {tenant.org_type || 'BUSINESS'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {assignedPlan ? (
                          <div className="flex items-center gap-1.5 text-amber-300 font-medium text-xs">
                            <Award className="w-3.5 h-3.5 text-amber-400" />
                            <span>{assignedPlan.name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono text-[11px]">Free Default</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {tenant.is_active ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
                            <CheckCircle className="w-3 h-3" /> सक्रिय
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-rose-400 font-mono">
                            <ShieldAlert className="w-3 h-3" /> निलंबित
                          </span>
                        )}
                      </td>

                      <td suppressHydrationWarning className="py-3.5 px-4 font-mono text-[11px] text-slate-400 tabular-nums">
                        {new Date(tenant.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => onAssignPlan(tenant)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/30 hover:border-amber-500 text-amber-300 hover:text-amber-200 text-xs font-semibold transition cursor-pointer"
                        >
                          योजना बदलें
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
