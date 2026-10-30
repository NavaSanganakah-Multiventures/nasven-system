'use client';

import React, { useState } from 'react';
import { X, Award, CheckCircle } from 'lucide-react';
import { AdminTenant, AdminPlan } from '@/lib/admin-api';

interface AssignPlanModalProps {
  tenant: AdminTenant | null;
  plans: AdminPlan[];
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (orgId: string, planId: string, billingCycle: string) => Promise<boolean>;
}

export function AssignPlanModal({
  tenant,
  plans,
  isOpen,
  onClose,
  onSubmit,
}: AssignPlanModalProps) {
  const [selectedPlanId, setSelectedPlanId] = useState(
    tenant?.plan_id || plans[0]?.plan_id || 'plan_lms_school_enterprise'
  );
  const [billingCycle, setBillingCycle] = useState('YEARLY');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !tenant) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const ok = await onSubmit(tenant.id, selectedPlanId, billingCycle);
    setIsSubmitting(false);
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#090e1c] border border-amber-500/30 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100 font-serif">योजना आवंटित करें</h3>
            <p className="text-[11px] text-slate-400">{tenant.name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1.5 font-medium">
              सब्सक्रिप्शन योजना का चयन करें (Target Plan)
            </label>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {plans.map((p) => {
                const isSelected = selectedPlanId === p.plan_id;
                return (
                  <div
                    key={p.plan_id}
                    onClick={() => setSelectedPlanId(p.plan_id)}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Award className={`w-4 h-4 ${isSelected ? 'text-amber-400' : 'text-slate-500'}`} />
                      <div>
                        <p className="text-xs font-semibold">{p.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          ₹{Number(p.price_monthly).toLocaleString('en-IN')}/माह · {p.module_scope}
                        </p>
                      </div>
                    </div>
                    {isSelected && <CheckCircle className="w-4 h-4 text-amber-400 shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1 font-medium">
              बिलिंग चक्र (Billing Cycle)
            </label>
            <select
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500/50"
            >
              <option value="MONTHLY">MONTHLY (मासिक नवीनीकरण)</option>
              <option value="YEARLY">YEARLY (वार्षिक संविदा)</option>
              <option value="LIFETIME">LIFETIME (आजीवन संस्थागत एक्सेस)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition cursor-pointer"
            >
              रद्द करें
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'आवंटित हो रहा है...' : 'योजना सक्रिय करें'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
