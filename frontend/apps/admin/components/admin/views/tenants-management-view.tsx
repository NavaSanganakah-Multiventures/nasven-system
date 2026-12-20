'use client';

import { useState } from 'react';
import { Search, Building2, CheckCircle, ShieldAlert, Award, Plus, Layers, Power, Loader2 } from 'lucide-react';
import { AdminTenant, AdminPlan } from '@/lib/admin-api';
import { systemTelemetryApi } from '@/lib/system-telemetry-api';
import { ManageOrgModulesModal } from '@/components/admin/modals/manage-org-modules-modal';

interface TenantsManagementViewProps {
  tenants: AdminTenant[];
  plans: AdminPlan[];
  token?: string | null;
  onAssignPlan: (tenant: AdminTenant) => void;
  onCreateTenant: () => void;
  onRefresh?: () => void;
}

export function TenantsManagementView({
  tenants,
  plans,
  token,
  onAssignPlan,
  onCreateTenant,
  onRefresh,
}: TenantsManagementViewProps) {
  const [search, setSearch] = useState('');
  const [moduleTenant, setModuleTenant] = useState<AdminTenant | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.slug.toLowerCase().includes(search.toLowerCase())
  );

  const handleToggleSuspension = async (t: AdminTenant) => {
    if (!token) return;
    const action = t.is_active ? 'निलंबित (Suspend)' : 'सक्रिय (Activate)';
    if (!window.confirm(`क्या आप संस्था "${t.name}" को ${action} करना चाहते हैं?`)) return;

    try {
      setTogglingId(t.id);
      if (t.is_active) {
        await systemTelemetryApi.suspendTenant(token, t.id);
      } else {
        await systemTelemetryApi.activateTenant(token, t.id);
      }
      onRefresh?.();
    } catch (err: any) {
      alert(err.message || 'त्रुटि हुई');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-foreground font-serif">पंजीकृत संस्थाएं एवं गुरुकुल (Tenants)</h2>
          <p className="text-xs text-muted">
            विभिन्न संस्थाओं के लाइसेंस, सक्रिय मॉड्यूल्स (LMS, Books, CRM), व स्थिति का प्रबंधन करें।
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onCreateTenant}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-background font-semibold text-xs flex items-center gap-2 transition shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> नई संस्था
          </button>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="संस्था या स्लग खोजें..."
              className="w-full pl-9 pr-3 py-2 bg-background border border-line rounded-xl text-xs text-foreground placeholder:text-text-soft focus:outline-none focus:border-amber-500/50"
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-surface border border-line/80 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-text-soft">
            <thead className="bg-background/80 border-b border-line text-[11px] font-mono text-muted">
              <tr>
                <th className="py-3.5 px-4 font-semibold">संस्था (Organization)</th>
                <th className="py-3.5 px-4 font-semibold">प्रकार</th>
                <th className="py-3.5 px-4 font-semibold">आवंटित योजना</th>
                <th className="py-3.5 px-4 font-semibold">स्थिति</th>
                <th className="py-3.5 px-4 font-semibold text-right">प्रशासनिक कार्य</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-sans">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted font-mono text-xs">
                    कोई संस्था नहीं मिली।
                  </td>
                </tr>
              ) : (
                filteredTenants.map((tenant) => {
                  const assignedPlan = plans.find((p) => p.plan_id === tenant.plan_id);
                  const isBusy = togglingId === tenant.id;

                  return (
                    <tr key={tenant.id} className="hover:bg-surface/40 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">{tenant.name}</p>
                            <p className="text-[10px] text-muted font-mono">{tenant.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-line text-text-soft">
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
                          <span className="text-muted font-mono text-[11px]">Free Default</span>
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
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setModuleTenant(tenant)}
                            className="px-2.5 py-1.5 rounded-lg bg-surface hover:bg-line border border-cyan-500/30 text-cyan-300 hover:text-cyan-200 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                            title="मॉड्यूल सक्षम/अक्षम करें"
                          >
                            <Layers className="w-3 h-3" />
                            <span>मॉड्यूल</span>
                          </button>
                          <button
                            onClick={() => onAssignPlan(tenant)}
                            className="px-2.5 py-1.5 rounded-lg bg-surface hover:bg-line border border-amber-500/30 text-amber-300 hover:text-amber-200 text-xs font-medium transition cursor-pointer"
                          >
                            योजना
                          </button>
                          <button
                            onClick={() => handleToggleSuspension(tenant)}
                            disabled={isBusy}
                            className={`p-1.5 rounded-lg border text-xs transition cursor-pointer ${
                              tenant.is_active
                                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20'
                                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                            }`}
                            title={tenant.is_active ? 'संस्था निलंबित करें' : 'संस्था सक्रिय करें'}
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {moduleTenant && (
        <ManageOrgModulesModal
          tenant={moduleTenant}
          token={token || null}
          onClose={() => setModuleTenant(null)}
          onUpdated={() => onRefresh?.()}
        />
      )}
    </div>
  );
}
