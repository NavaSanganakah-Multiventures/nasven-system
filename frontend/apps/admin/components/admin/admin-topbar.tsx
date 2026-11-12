'use client';

import React from 'react';
import { ShieldCheck, LogOut, Cpu, Database, KeyRound } from 'lucide-react';
import { VedicMuhurtaBar } from './vedic-muhurta-bar';

interface AdminTopbarProps {
  activeTab: string;
  adminName: string;
  adminEmail: string;
  token?: string | null;
  onLogout: () => void;
}

const TAB_TITLES: Record<string, string> = {
  overview: 'Executive Dashboard & Platform Telemetry',
  'client-portal': 'Client Deliverables, Vault & Cloudflare Deployments',
  'vedic-os': 'नवसंगणकः वैदिक V-OS Telemetry & Control Cockpit',
  integrations: 'Custom Integrations, Scoped API Keys & Webhooks Engine',
  plans: 'Dynamic Subscription Plans & Quota Engine',
  tenants: 'Tenant Institutions & Organization Governance',
  smtp: 'Dual-Zone Enterprise SMTP Mailer Control',
  'security-sessions': 'सत्र एवं 2FA सुरक्षा नियंत्रण (Active Sessions & 2FA Guard)',
  migrations: 'PostgreSQL DDL Migration Auditing & Schemas',
};

export function AdminTopbar({ activeTab, adminName, adminEmail, token, onLogout }: AdminTopbarProps) {
  const isPortal = typeof window !== 'undefined' && window.location.hostname.includes('portal');

  return (
    <header className="h-16 px-6 bg-[#0a0f1d] border-b border-slate-800/80 flex items-center justify-between gap-8 shrink-0 select-none">
      <div className="flex items-center gap-3">
        <span className="text-xs text-amber-500/80 font-mono tracking-wider">
          {isPortal ? 'NASVEN CLIENT PORTAL' : 'NASVEN COMMAND'}
        </span>
        <span className="text-slate-600">/</span>
        <h2 className="text-sm font-semibold text-slate-100">{TAB_TITLES[activeTab] || 'Master Administration'}</h2>
      </div>

      <div className="flex items-center gap-4">
        {/* Live Kaal-Jnana Auspicious Aura Bar */}
        <VedicMuhurtaBar token={token || null} />

        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono">
          <Database className="w-3.5 h-3.5 text-emerald-400" />
          <span>PostgreSQL Active</span>
        </div>

        <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono">
          <Cpu className="w-3.5 h-3.5 text-amber-400" />
          <span>Sovereign Core VPS</span>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono">
          <KeyRound className="w-3.5 h-3.5 text-amber-400" />
          <span>2FA OTP Active ✓</span>
        </div>

        <div className="flex items-center gap-3 pl-2 border-l border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 flex items-center justify-center text-slate-950 font-bold text-xs shadow-md">
              <ShieldCheck className="w-4 h-4 text-slate-950" />
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-semibold text-slate-200 leading-tight">{adminName}</p>
              <p className="text-[10px] text-slate-400 font-mono leading-tight">{adminEmail}</p>
            </div>
          </div>

          <button
            onClick={onLogout}
            title="Sign Out of Master Console"
            className="p-2 rounded-lg bg-slate-900 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-800/50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
