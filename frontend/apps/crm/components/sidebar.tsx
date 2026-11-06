'use client';

import React from 'react';
import {
  LayoutDashboard,
  GitPullRequest,
  Users,
  BarChart3,
  Building2,
  ShieldCheck,
  LogOut,
  ChevronRight,
  LifeBuoy,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useCrm } from '@/lib/crm-context';

export function Sidebar() {
  const { user, role, logout } = useAuth();
  const { activeTab, setActiveTab, stats } = useCrm();

  const navItems = [
    {
      id: 'dashboard' as const,
      label: 'Dashboard',
      icon: LayoutDashboard,
      count: stats.total,
    },
    {
      id: 'pipeline' as const,
      label: 'Deals & Pipeline',
      icon: GitPullRequest,
      count: stats.totalDeals,
    },
    {
      id: 'contacts' as const,
      label: 'Contacts & Leads',
      icon: Users,
      count: stats.total,
    },
    {
      id: 'desk' as const,
      label: 'Desk Support & SLA',
      icon: LifeBuoy,
      count: stats.openTickets,
    },
    {
      id: 'reports' as const,
      label: 'Reports & Analytics',
      icon: BarChart3,
    },
  ];

  return (
    <aside className="w-64 shrink-0 flex flex-col justify-between border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 h-screen select-none">
      {/* Brand Header */}
      <div>
        <div className="p-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
              N
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-neutral-900 dark:text-white leading-tight">
                NASVEN CRM
              </div>
              <div className="text-[11px] text-neutral-500 leading-tight">
                Navasanganakah Multiventures
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-neutral-100 dark:border-neutral-900 text-[10px] text-neutral-400 font-mono">
            CIN: U62011MP2026OPC087708
          </div>
        </div>

        {/* Navigation items */}
        <nav className="p-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-white dark:bg-neutral-800 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.count !== undefined ? (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-neutral-300' : 'text-neutral-400'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Organization & User Profile Footer */}
      <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/40">
        <div className="flex items-center gap-2 mb-2 text-xs text-neutral-600 dark:text-neutral-300">
          <Building2 className="w-3.5 h-3.5 text-neutral-400" />
          <span className="truncate font-medium">Biaora & Rajgarh HQ</span>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-neutral-200 dark:border-neutral-800 text-xs">
          <div className="truncate mr-2">
            <div className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
              {user?.fullName || 'Acharya Dheerendra'}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 font-mono">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>{role}</span>
              <span>·</span>
              <span className="truncate">{user?.email}</span>
            </div>
          </div>
          <button
            onClick={logout}
            title="Log Out"
            className="p-1.5 rounded text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
