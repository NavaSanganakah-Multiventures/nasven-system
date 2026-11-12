'use client';

import React from 'react';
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
  HardDriveDownload,
  Cpu,
  ShieldCheck,
  Bot,
  Rocket,
} from 'lucide-react';

interface AdminSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isSuperAdmin?: boolean;
}

export function AdminSidebar({ activeTab, onTabChange, isSuperAdmin = true }: AdminSidebarProps) {
  const isPortal = typeof window !== 'undefined' && window.location.hostname.includes('portal');

  const allNavItems = [
    { id: 'client-portal', label: 'Client Portal (डिप्लॉय)', icon: Rocket },
    { id: 'overview', label: 'Master Overview', icon: LayoutDashboard },
    { id: 'ai-copilot', label: 'AI Staff Copilot (चैट)', icon: Bot },
    { id: 'vedic-os', label: 'वैदिक V-OS Engine', icon: Sparkles },
    { id: 'tenants', label: 'Tenant Organizations', icon: Building2 },
    { id: 'disaster-recovery', label: 'Disaster Recovery', icon: HardDriveDownload },
    { id: 'jobs-telemetry', label: 'Heavy-Worker Queue', icon: Cpu },
    { id: 'integrations', label: 'Custom Integrations', icon: Key },
    { id: 'verification', label: 'Verification Queue', icon: Clock3 },
    { id: 'plans', label: 'Subscription Plans', icon: CreditCard },
    { id: 'smtp', label: 'Dual-Zone SMTP', icon: Mail },
    { id: 'security-sessions', label: 'सत्र व 2FA सुरक्षा', icon: ShieldCheck },
    { id: 'migrations', label: 'Database Migrations', icon: Database },
    { id: 'hosting', label: 'Hosting & Domains', icon: Globe },
    { id: 'vps-ports', label: 'VPS Services & Ports', icon: Server },
  ];

  const navItems = isSuperAdmin
    ? (isPortal ? allNavItems : [allNavItems[1], allNavItems[0], ...allNavItems.slice(2)])
    : [{ id: 'client-portal', label: 'Client Deliverables & Vault', icon: Rocket }];

  return (
    <aside className="w-64 bg-[#070b16] border-r border-slate-800/80 flex flex-col justify-between shrink-0 select-none">
      <div>
        {/* Brand Header */}
        <div className="h-16 px-6 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20">
              <Shield className="w-4 h-4 text-slate-950" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wider text-slate-100 font-serif">NASVEN</h1>
              <p className="text-[10px] text-amber-400/90 font-mono">
                {isPortal ? 'CLIENT PORTAL' : 'SUPERADMIN CONSOLE'}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="p-4 space-y-1">
          <p className="px-3 py-1.5 text-[10px] font-mono tracking-widest text-slate-400 uppercase">
            {isPortal ? 'Client Deliverables' : 'Platform Governance'}
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${isActive
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                  }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick App Switcher */}
        {isSuperAdmin && !isPortal && (
          <div className="p-4 pt-0 space-y-1">
            <p className="px-3 py-1.5 text-[10px] font-mono tracking-widest text-slate-400 uppercase">
              Domain Applications
            </p>
            <Link
              href="/dashboard"
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 transition"
            >
              <span className="flex items-center gap-2.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Adityanveshan LMS</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-600" />
            </Link>
            <Link
              href="/"
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 transition"
            >
              <span className="flex items-center gap-2.5">
                <Database className="w-3.5 h-3.5 text-emerald-500" />
                <span>Root Backend Gateway</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-600" />
            </Link>
          </div>
        )}
      </div>

      {/* Corporate Metadata Footer */}
      <div className="p-4 border-t border-slate-800/80 bg-[#050811] text-[10px] text-slate-400 space-y-1">
        <p className="font-semibold text-slate-300 truncate">NAVASANGANAKAH MULTIVENTURES</p>
        <p className="font-mono text-slate-400">CIN: U62011MP2026OPC087708</p>
        <p className="text-[9px] text-amber-500/80">Director: Acharya Pandit Dheerendra Tripathi</p>
      </div>
    </aside>
  );
}
