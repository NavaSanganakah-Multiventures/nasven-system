'use client';

import { useSyncExternalStore } from 'react';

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
  'vedic-os': 'नवसंगणकः वैदिक V-OS Telemetry & Control Cockpit',
  integrations: 'Custom Integrations, Scoped API Keys & Webhooks Engine',
  'oauth-clients': 'OAuth Clients',
  products: 'उत्पाद और मूल्य',
  plans: 'Dynamic Subscription Plans & Quota Engine',
  tenants: 'Tenant Institutions & Organization Governance',
  smtp: 'Dual-Zone Enterprise SMTP Mailer Control',
  'security-sessions': 'सत्र एवं 2FA सुरक्षा नियंत्रण (Active Sessions & 2FA Guard)',
  migrations: 'PostgreSQL DDL Migration Auditing & Schemas',
};

const WIDE_VIEWPORT = '(min-width: 80rem)';
function subscribeWideViewport(onChange: () => void) {
  const media = window.matchMedia(WIDE_VIEWPORT);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}
const getWideViewport = () => window.matchMedia(WIDE_VIEWPORT).matches;
const getServerViewport = () => false;

export function AdminTopbar({ activeTab, adminName, adminEmail, token, onLogout }: AdminTopbarProps) {
  const wideViewport = useSyncExternalStore(subscribeWideViewport, getWideViewport, getServerViewport);
  return (
    <header className="h-16 px-3 lg:px-6 bg-surface border-b border-line/80 flex items-center justify-between gap-2 lg:gap-8 shrink-0 select-none">
      <div className="flex items-center min-w-0 gap-3">
        <span className="hidden 2xl:inline text-xs text-amber-500/80 font-mono tracking-wider">
          NASVEN COMMAND
        </span>
        <span className="hidden 2xl:inline text-text-soft">/</span>
        <h2 className="text-sm font-semibold text-foreground truncate">{TAB_TITLES[activeTab] || 'Master Administration'}</h2>
      </div>

      <div className="flex shrink-0 items-center gap-2 lg:gap-4">
        <div className="hidden xl:grid gap-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono">
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>PostgreSQL Active</span>
            </div>

            <div className="flex items-center gap-2 px-3 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono">
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span>Sovereign Core VPS</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>2FA OTP Active ✓</span>
            </div>
          </div>
          {/* The permanent, height-constrained slot uses the badge row's width so delayed telemetry cannot move the title or logout. */}
          <div role="group" aria-label="Vedic Muhurta" className="w-0 min-w-full h-7 flex items-center overflow-x-auto">
            {wideViewport && <VedicMuhurtaBar token={token || null} />}
          </div>
        </div>

        <div className="flex items-center gap-3 pl-2 border-l border-line">
          <div className="hidden md:flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 flex items-center justify-center text-background font-bold text-xs shadow-md">
              <ShieldCheck className="w-4 h-4 text-background" />
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-semibold text-foreground leading-tight">{adminName}</p>
              <p className="text-[10px] text-muted font-mono leading-tight">{adminEmail}</p>
            </div>
          </div>

          <button
            onClick={onLogout}
            title="Sign Out of Master Console" aria-label="Sign out"
            className="min-h-11 min-w-11 flex items-center justify-center p-2 rounded-lg bg-surface hover:bg-rose-950/40 text-muted hover:text-rose-400 border border-line hover:border-rose-800/50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
