'use client';

import Link from 'next/link';
import {
  LayoutDashboard,
  CreditCard,
  Building2,
  Mail,
  Database,
  ExternalLink,
  Shield,
  Sparkles,
  Server,
  Globe,
  Clock3,
  Key,
  KeyRound,
  HardDriveDownload,
  Cpu,
  ShieldCheck,
  Newspaper,
  Users,
  Tag,
} from 'lucide-react';

interface AdminSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function AdminSidebar({ activeTab, onTabChange }: AdminSidebarProps) {
  const allNavItems = [
    { id: 'overview', label: 'Master Overview', icon: LayoutDashboard },
    { id: 'vedic-os', label: 'वैदिक V-OS Engine', icon: Sparkles },
    { id: 'vartalekh', label: 'VartaLekh प्रबंधन', icon: Newspaper },
    { id: 'tenants', label: 'Tenant Organizations', icon: Building2 },
    { id: 'clients', label: 'Client Projects', icon: Users },
    { id: 'disaster-recovery', label: 'Disaster Recovery', icon: HardDriveDownload },
    { id: 'jobs-telemetry', label: 'Heavy-Worker Queue', icon: Cpu },
    { id: 'integrations', label: 'Custom Integrations', icon: Key },
    { id: 'oauth-clients', label: 'OAuth Clients', icon: KeyRound },
    { id: 'verification', label: 'Verification Queue', icon: Clock3 },
    { id: 'plans', label: 'Subscription Plans', icon: CreditCard },
    { id: 'products', label: 'उत्पाद और मूल्य', icon: Tag },
    { id: 'smtp', label: 'Dual-Zone SMTP', icon: Mail },
    { id: 'security-sessions', label: 'सत्र व 2FA सुरक्षा', icon: ShieldCheck },
    { id: 'migrations', label: 'Database Migrations', icon: Database },
    { id: 'hosting', label: 'Hosting & Domains', icon: Globe },
    { id: 'vps-ports', label: 'VPS Services & Ports', icon: Server },
  ];

  const navItems = allNavItems;

  return (
    <aside className="w-14 lg:w-64 bg-surface-2 border-r border-line/80 flex flex-col justify-between shrink-0 select-none overflow-y-auto">
      <div>
        {/* Brand Header */}
        <div className="h-16 px-3 lg:px-6 border-b border-line/80 flex items-center justify-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-background font-bold text-sm shadow-lg shadow-amber-500/20">
              <Shield className="w-4 h-4 text-background" />
            </div>
            <div className="hidden lg:block">
              <h1 className="text-sm font-bold tracking-wider text-foreground font-serif">NASVEN</h1>
              <p className="text-[10px] text-amber-400/90 font-mono">
                SUPERADMIN CONSOLE
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="p-1.5 lg:p-4 space-y-1">
          <p className="hidden lg:block px-3 py-1.5 text-[10px] font-mono tracking-widest text-muted uppercase">
            Platform Governance
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)} aria-label={item.label} title={item.label} aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-11 flex items-center justify-center lg:justify-start gap-3 px-2 lg:px-3.5 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${isActive
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm'
                    : 'text-muted hover:text-foreground hover:bg-surface/60 border border-transparent'
                  }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-muted'}`} />
                <span className="hidden lg:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick App Switcher */}
        <div className="p-1.5 lg:p-4 pt-0 space-y-1">
          <p className="hidden lg:block px-3 py-1.5 text-[10px] font-mono tracking-widest text-muted uppercase">
            Domain Applications
          </p>
          <Link
            href="/" aria-label="Root Backend Gateway" title="Root Backend Gateway"
            className="w-full min-h-11 flex items-center justify-center lg:justify-between px-2 lg:px-3.5 py-2 rounded-xl text-xs text-muted hover:text-foreground hover:bg-surface/60 transition"
          >
            <span className="flex items-center gap-2.5">
              <Database className="w-3.5 h-3.5 text-emerald-500" />
              <span className="hidden lg:inline">Root Backend Gateway</span>
            </span>
            <ExternalLink className="hidden lg:block w-3.5 h-3.5 text-text-soft" />
          </Link>
        </div>
      </div>

      {/* Corporate Metadata Footer */}
      <div className="hidden lg:block p-4 border-t border-line/80 bg-surface-2 text-[10px] text-muted space-y-1">
        <p className="font-semibold text-text-soft truncate">NAVASANGANAKAH MULTIVENTURES</p>
        <p className="font-mono text-muted">CIN: U62011MP2026OPC087708</p>
        <p className="text-[9px] text-amber-500/80">Director: Acharya Pandit Dheerendra Tripathi</p>
      </div>
    </aside>
  );
}
