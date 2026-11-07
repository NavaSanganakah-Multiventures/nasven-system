'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Layers,
  CheckCircle,
  GraduationCap,
  BookOpen,
  Users,
  Compass,
  LifeBuoy,
  Flame,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { systemTelemetryApi, OrgModulesConfig } from '@/lib/system-telemetry-api';
import { AdminTenant } from '@/lib/admin-api';

interface ManageOrgModulesModalProps {
  tenant: AdminTenant;
  token: string | null;
  onClose: () => void;
  onUpdated: () => void;
}

const MODULE_OPTIONS = [
  { id: 'lms', label: 'Adityanveshan LMS (स्वाध्याय वेदिका)', description: 'कोर्स, परीक्षा, छात्र रजिस्टर, व टीसी जनरेशन', icon: GraduationCap, color: 'text-amber-400', bg: 'bg-amber-500/10' },
  { id: 'books', label: 'Sovereign Books (लेखा एवं बहीखाता)', description: 'GST इनवॉइसिंग, डबल-एंट्री लेजर व वास्तु कैश-फ्लो', icon: BookOpen, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  { id: 'crm', label: 'Sovereign CRM (ग्राहक व संपर्क)', description: 'लीड्स, डील्स, व वैदिक मुहूर्त पाइपलाइन क्लोजिंग', icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  { id: 'astrology', label: 'Vedic Jyotish (ज्योतिष एवं गोचर)', description: 'जन्म कुंडली, दशा, नवग्रह पंचांग, व साढ़ेसाती विश्लेषण', icon: Compass, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  { id: 'desk', label: 'Vedic Support Desk (सहायता केंद्र)', description: 'टिकट्स, SLA ट्रैकिंग, व त्रिगुण आधारित कार्य आवंटन', icon: LifeBuoy, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  { id: 'yagya', label: 'Yagya Ashram (यज्ञ एवं अनुष्ठान)', description: 'यज्ञशाला प्रबंधन, संकल्प सूची, व पुरोहित आवंटन', icon: Flame, color: 'text-orange-400', bg: 'bg-orange-500/10' },
];

export function ManageOrgModulesModal({ tenant, token, onClose, onUpdated }: ManageOrgModulesModalProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [enabledModules, setEnabledModules] = useState<string[]>([]);

  useEffect(() => {
    async function fetchModules() {
      if (!token) return;
      try {
        setLoading(true);
        const res = await systemTelemetryApi.getOrgModules(token, tenant.id);
        if (res.success && res.data) setEnabledModules(res.data.enabledModules || []);
        else setError(res.error?.message || 'मॉड्यूल लोड करने में विफल');
      } catch (err: any) {
        setError(err.message || 'नेटवर्क त्रुटि');
      } finally {
        setLoading(false);
      }
    }
    fetchModules();
  }, [tenant.id, token]);

  const toggleModule = (modId: string) => {
    setEnabledModules((prev) => prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId]);
  };

  const handleSave = async () => {
    if (!token) return;
    if (enabledModules.length === 0) {
      setError('कम से कम एक मॉड्यूल सक्रिय होना अनिवार्य है।');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const res = await systemTelemetryApi.updateOrgModules(token, tenant.id, enabledModules);
      if (res.success) {
        setSuccess('संस्था के मॉड्यूल सफलतापूर्वक अपडेट कर दिए गए हैं।');
        setTimeout(() => { onUpdated(); onClose(); }, 800);
      } else {
        setError(res.error?.message || 'मॉड्यूल सहेजने में विफल');
      }
    } catch (err: any) {
      setError(err.message || 'त्रुटि हुई');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-xl rounded-2xl bg-[#090e1c] border border-amber-500/30 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100 font-serif">संस्था मॉड्यूल नियंत्रण (Module Mesh)</h2>
              <p className="text-[11px] text-slate-400">{tenant.name} ({tenant.slug})</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs font-mono">
            <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            <span>सक्रिय मॉड्यूल लोड हो रहे हैं...</span>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
            {MODULE_OPTIONS.map((mod) => {
              const Icon = mod.icon;
              const isEnabled = enabledModules.includes(mod.id);
              return (
                <div
                  key={mod.id}
                  onClick={() => toggleModule(mod.id)}
                  className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                    isEnabled ? 'bg-slate-900/90 border-amber-500/40 shadow-sm' : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg ${mod.bg} border border-slate-700 flex items-center justify-center ${mod.color} shrink-0`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-200">{mod.label}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{mod.description}</p>
                    </div>
                  </div>
                  <div className={`w-10 h-5 rounded-full transition-colors flex items-center p-0.5 shrink-0 ${isEnabled ? 'bg-amber-500 justify-end' : 'bg-slate-800 justify-start'}`}>
                    <div className="w-4 h-4 rounded-full bg-slate-950 shadow-md" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-800 pt-3">
          <p className="text-[11px] text-slate-400 font-mono">
            सक्रिय मॉड्यूल: <span className="text-amber-400">{enabledModules.length}</span>/6
          </p>
          <div className="flex items-center gap-2">
            <button onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-medium transition cursor-pointer">
              रद्द करें
            </button>
            <button
              onClick={handleSave}
              disabled={saving || loading}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-2 transition shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              परिवर्तन सहेजें
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
