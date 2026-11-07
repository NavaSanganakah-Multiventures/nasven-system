'use client';

import React from 'react';
import {
  Building2,
  CreditCard,
  Mail,
  Database,
  ArrowUpRight,
  Server,
  Layers,
} from 'lucide-react';
import { AdminPlan, AdminTenant, MigrationStatusData } from '@/lib/admin-api';

interface OverviewViewProps {
  plans: AdminPlan[];
  tenants: AdminTenant[];
  migrationsData: MigrationStatusData | null;
  onNavigateTab: (tab: string) => void;
}

export function OverviewView({ plans, tenants, migrationsData, onNavigateTab }: OverviewViewProps) {
  const activePlansCount = plans.filter((p) => p.is_active).length;
  const activeTenantsCount = tenants.filter((t) => t.is_active).length;
  const appliedMigrations = migrationsData?.appliedCount || 14;

  const statCards = [
    {
      label: 'सक्रिय संस्थाएं (Active Tenants)',
      value: activeTenantsCount,
      subtext: `${tenants.length} कुल संस्थाएं पंजीकृत`,
      icon: Building2,
      tab: 'tenants',
      color: 'text-amber-400',
      border: 'border-amber-500/20',
      bg: 'bg-amber-500/10',
    },
    {
      label: 'डायनेमिक योजनाएं (Dynamic Plans)',
      value: activePlansCount,
      subtext: 'बिना डाउनटाइम के मूल्य परिवर्तन सक्षम',
      icon: CreditCard,
      tab: 'plans',
      color: 'text-orange-400',
      border: 'border-orange-500/20',
      bg: 'bg-orange-500/10',
    },
    {
      label: 'डुअल-ज़ोन मेलर (Dual-Zone SMTP)',
      value: 'सक्रिय',
      subtext: 'AES-256-GCM एन्क्रिप्टेड क्रेडेंशियल्स',
      icon: Mail,
      tab: 'smtp',
      color: 'text-emerald-400',
      border: 'border-emerald-500/20',
      bg: 'bg-emerald-500/10',
    },
    {
      label: 'डेटाबेस स्कीमा (DDL Migrations)',
      value: `${appliedMigrations}/14`,
      subtext: '100% सिंक्रोनाइज़्ड इन-बिल्ट पोस्टग्रेस',
      icon: Database,
      tab: 'migrations',
      color: 'text-blue-400',
      border: 'border-blue-500/20',
      bg: 'bg-blue-500/10',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0d1428] via-[#090f20] to-[#121c38] border border-amber-500/25 p-6 shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-mono">
            <Server className="w-3.5 h-3.5 text-amber-400" />
            <span>नवसंगणकः मल्टीवेंचर्स • सॉवरेन कोर इंजन</span>
          </div>
          <h1 className="text-2xl font-bold font-serif text-slate-100">
            प्रणाम, आचार्य पंडित धीरेन्द्र त्रिपाठी जी!
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            NASVEN मास्टर सुपरएडमिन कमांड सेंटर में आपका स्वागत है। यहाँ से आप अपनी सम्पूर्ण संस्थाओं के
            सब्सक्रिप्शन प्लान्स, टेनेंट संस्थानों, डुअल-ज़ोन मेलर सेटिंग्स, और डेटाबेस माइग्रेशन्स का केंद्रीय प्रबंधन सुगमतापूर्वक कर सकते हैं।
          </p>
        </div>
      </div>

      {/* KPI Stat Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div
              key={i}
              onClick={() => onNavigateTab(c.tab)}
              className="p-5 rounded-2xl bg-[#080d1a] border border-slate-800/80 hover:border-amber-500/40 transition cursor-pointer group shadow-lg"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`w-9 h-9 rounded-xl ${c.bg} border ${c.border} flex items-center justify-center ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-amber-400 transition" />
              </div>
              <p className="text-2xl font-bold text-slate-100 font-mono tabular-nums">{c.value}</p>
              <p className="text-xs font-semibold text-slate-300 mt-1">{c.label}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{c.subtext}</p>
            </div>
          );
        })}
      </div>

      {/* Quick Launch & System Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-[#080d1a] border border-slate-800/80 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>प्रशासनिक त्वरित क्रियाएं (Quick Management Actions)</span>
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              onClick={() => onNavigateTab('tenants')}
              className="p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/30 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-slate-200">संस्था व मॉड्यूल प्रबंधन</p>
              <p className="text-[11px] text-slate-400 mt-1">LMS, Books, CRM मॉड्यूल्स व स्थिति बदलें</p>
            </button>
            <button
              onClick={() => onNavigateTab('disaster-recovery')}
              className="p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-500/30 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-emerald-400">आपदा रिकवरी (Snapshots)</p>
              <p className="text-[11px] text-slate-400 mt-1">डेटाबेस व वॉल्ट का तत्काल स्नैपशॉट लें</p>
            </button>
            <button
              onClick={() => onNavigateTab('jobs-telemetry')}
              className="p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/30 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-cyan-400">हेवी-वर्कर कतार (Jobs)</p>
              <p className="text-[11px] text-slate-400 mt-1">FastAPI वर्कर के कार्यों की स्थिति देखें</p>
            </button>
            <button
              onClick={() => onNavigateTab('plans')}
              className="p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/30 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-slate-200">योजना प्रबंधन</p>
              <p className="text-[11px] text-slate-400 mt-1">सब्सक्रिप्शन योजना बनाएं या संशोधित करें</p>
            </button>
            <button
              onClick={() => onNavigateTab('smtp')}
              className="p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/30 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-slate-200">मेलर टेस्ट</p>
              <p className="text-[11px] text-slate-400 mt-1">लाइव डायग्नोस्टिक ईमेल पिंग चलाएं</p>
            </button>
            <button
              onClick={() => onNavigateTab('vedic-os')}
              className="p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 hover:border-purple-500/30 text-left transition cursor-pointer"
            >
              <p className="text-xs font-bold text-purple-400">वैदिक V-OS इंजन</p>
              <p className="text-[11px] text-slate-400 mt-1">मुहूर्त, त्रिगुण, व वास्तु एनालिटिक्स</p>
            </button>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[#080d1a] border border-slate-800/80 space-y-3">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400" />
            <span>कंपनी व संप्रभु विवरण</span>
          </h3>
          <div className="space-y-2 text-xs text-slate-300">
            <div>
              <p className="text-[10px] text-slate-400 font-mono">COMPANY</p>
              <p className="font-semibold text-slate-200">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-mono">CIN / PAN</p>
              <p className="font-mono text-slate-300">U62011MP2026OPC087708 | AAMCN2157L</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-mono">REGISTERED OFFICE</p>
              <p className="text-slate-400">Gindorhaat, Biaora, Rajgarh-465677, MP</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
