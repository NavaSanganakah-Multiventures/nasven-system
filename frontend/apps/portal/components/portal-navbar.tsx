'use client';

import React from 'react';
import { Shield, Building2, LogOut, CheckCircle2 } from 'lucide-react';

interface PortalNavbarProps {
  orgName: string;
  userEmail: string;
  userName?: string;
  onLogout: () => void;
}

export function PortalNavbar({
  orgName,
  userEmail,
  userName,
  onLogout,
}: PortalNavbarProps) {
  return (
    <header className="h-16 px-6 bg-[#0a0f1d] border-b border-slate-800/80 flex items-center justify-between shrink-0 select-none">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20">
            <Shield className="w-4 h-4 text-slate-950" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-wider text-slate-100 font-serif">NASVEN</span>
            <span className="text-[10px] text-emerald-400 font-mono block -mt-0.5 tracking-widest">
              CLIENT PORTAL
            </span>
          </div>
        </div>

        <span className="text-slate-700">|</span>

        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-200">
          <Building2 className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-medium truncate max-w-[200px]">{orgName}</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Sovereign Edge Active</span>
        </div>

        <div className="text-right hidden md:block">
          <p className="text-xs font-medium text-slate-200">{userName || 'Authorized Client'}</p>
          <p className="text-[10px] text-slate-400 font-mono truncate max-w-[180px]">{userEmail}</p>
        </div>

        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900 hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-500/30 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}

