'use client';

import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { AdminPlan } from '@/lib/admin-api';

interface EditPlanModalProps {
  plan: AdminPlan | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (planId: string, data: any) => Promise<boolean>;
}

const AVAILABLE_FEATURES = [
  { id: 'lms_core', label: 'कोर एलएमएस व पाठ्यक्रम प्रबंधन' },
  { id: 'livekit_classroom', label: 'लाइव वीडियो कक्षाएं (LiveKit WebRTC)' },
  { id: 'collaborative_whiteboard', label: 'वेक्टर लाइव व्हाइटबोर्ड (Collab Whiteboard)' },
  { id: 'school_scholar_register', label: 'छात्र दाखिल-खारिज रजिस्टर (Scholar Register)' },
  { id: 'school_tc_engine', label: 'डिजिटल टीसी व प्रमाण-पत्र (QR Verified TC)' },
  { id: 'custom_smtp_server', label: 'संस्थागत कस्टम मेलर (Custom SMTP Server)' },
];

export function EditPlanModal({ plan, isOpen, onClose, onSubmit }: EditPlanModalProps) {
  const [name, setName] = useState(plan?.name || '');
  const [description, setDescription] = useState(plan?.description || '');
  const [priceMonthly, setPriceMonthly] = useState(plan?.price_monthly || 0);
  const [priceYearly, setPriceYearly] = useState(plan?.price_yearly || 0);
  const [isActive, setIsActive] = useState(plan?.is_active ?? true);
  const [selectedFeatures, setSelectedFeatures] = useState<Record<string, boolean>>(plan?.features || {});
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !plan) return null;

  const toggleFeature = (id: string) => {
    setSelectedFeatures((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const success = await onSubmit(plan.plan_id, {
      name,
      description,
      priceMonthly: Number(priceMonthly),
      priceYearly: Number(priceYearly),
      isActive,
      features: selectedFeatures,
    });
    setIsSubmitting(false);
    if (success) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg my-8 rounded-2xl bg-[#090e1c] border border-amber-500/30 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100 font-serif">योजना संपादित करें: {plan.name}</h3>
            <p className="text-[11px] text-slate-400 font-mono">Plan ID: {plan.plan_id}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">योजना का नाम (Display Name)</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">मासिक शुल्क (₹/माह)</label>
              <input
                type="number"
                required
                value={priceMonthly}
                onChange={(e) => setPriceMonthly(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:border-amber-500/50"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">वार्षिक शुल्क (₹/वर्ष)</label>
              <input
                type="number"
                required
                value={priceYearly}
                onChange={(e) => setPriceYearly(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:border-amber-500/50"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">विवरण (Description)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActivePlan"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded bg-slate-950 border-slate-800 text-amber-500"
            />
            <label htmlFor="isActivePlan" className="text-xs text-slate-300 cursor-pointer">
              योजना सक्रिय रखें (Subscribers can purchase and use)
            </label>
          </div>

          {/* Feature Checklist */}
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] text-slate-300 font-medium">सुविधाएं एवं क्षमताएं (Feature Toggles):</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AVAILABLE_FEATURES.map((f) => {
                const isChecked = Boolean(selectedFeatures[f.id]);
                return (
                  <div
                    key={f.id}
                    onClick={() => toggleFeature(f.id)}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition select-none ${
                      isChecked ? 'bg-amber-500/10 border-amber-500/40 text-amber-300' : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded flex items-center justify-center text-xs shrink-0 ${isChecked ? 'bg-amber-500 text-slate-950' : 'border border-slate-700'}`}>
                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="text-[11px]">{f.label}</span>
                  </div>
                );
              })}
            </div>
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
              {isSubmitting ? 'सहेजा जा रहा है...' : 'परिवर्तन सहेजें'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
