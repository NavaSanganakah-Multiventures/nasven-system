'use client';

import React from 'react';
import { Plus, Download, Moon, Sun, Server, Sparkles } from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { useAuth } from '@/lib/auth-context';

export function TopBar() {
  const { activeTab, setIsCreateModalOpen, exportCsv } = useCrm();
  const { networkMode, setNetworkMode } = useAuth();
  const [isDark, setIsDark] = React.useState(true);

  React.useEffect(() => {
    // default dark theme for executive SaaS look
    document.documentElement.classList.add('dark');
  }, []);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    }
  };

  const getBreadcrumbTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return 'Executive Overview';
      case 'pipeline':
        return 'Sales Pipeline & Kanban';
      case 'contacts':
        return 'Institutional Leads & Contacts';
      case 'reports':
        return 'Analytics & Conversion Reports';
    }
  };

  return (
    <header className="h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white/80 dark:bg-neutral-950/80 backdrop-blur-md px-6 flex items-center justify-between gap-8 select-none z-10 shrink-0">
      {/* Zone 1: Contextual Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500 whitespace-nowrap shrink-0">
        <span className="text-neutral-400">NASVEN</span>
        <span>/</span>
        <span className="font-semibold text-neutral-900 dark:text-white">
          {getBreadcrumbTitle()}
        </span>
      </div>

      {/* Zone 2: Network / Mode Switcher */}
      <div className="hidden md:flex items-center gap-2 text-xs text-neutral-500">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          <Server className="w-3.5 h-3.5 text-emerald-500" />
          <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300">
            {networkMode === 'live' ? 'VPS: api.nasven.com' : 'Direct Dedicated Gateway'}
          </span>
          <button
            onClick={() => setNetworkMode(networkMode === 'live' ? 'standalone-demo' : 'live')}
            className="ml-1 text-[10px] text-sky-500 hover:underline"
          >
            {networkMode === 'live' ? 'Switch Standalone' : 'Switch Live'}
          </button>
        </div>
      </div>

      {/* Zone 3: Primary Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          onClick={exportCsv}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export CSV</span>
        </button>

        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg shadow-sm transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Lead</span>
        </button>

        <button
          onClick={toggleTheme}
          title="Toggle Theme"
          className="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
}
