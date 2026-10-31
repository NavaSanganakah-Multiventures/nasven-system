'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Building2, ChevronDown, CheckCircle2, Clock3, RefreshCw, Plus } from 'lucide-react';
import { OrgMembership, getStoredMemberships } from '@/lib/api-client';
import { orgAPI } from '@/lib/api-orgs';

interface OrgSwitcherProps {
  activeOrgName?: string;
}

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'स्वामी',
  ADMIN: 'निदेशक',
  MANAGER: 'प्रबंधक',
  STAFF: 'आचार्य',
  STUDENT: 'साधक',
  MEMBER: 'सदस्य',
};

const TYPE_LABELS: Record<string, string> = {
  SCHOOL: 'विद्यालय',
  GURUKUL: 'गुरुकुल',
  UNIVERSITY: 'विश्वविद्यालय',
  COLLEGE: 'महाविद्यालय',
  BUSINESS: 'संस्थान',
  ENTERPRISE: 'उद्यम',
};

/** Active org switcher — ek user multiple orgs ka member ho sakta hai */
export function OrgSwitcher({ activeOrgName }: OrgSwitcherProps) {
  const [memberships, setMemberships] = useState<OrgMembership[] | null>(null);
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMemberships(getStoredMemberships());
    orgAPI
      .myOrgs()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) setMemberships(res.data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const active = memberships?.find((m) => m.isActiveOrg) || memberships?.[0] || null;
  if (!memberships || memberships.length <= 1) return null;

  const handleSwitch = async (orgId: string) => {
    if (switching) return;
    setSwitching(true);
    setMessage(null);
    const res = await orgAPI.switchOrg(orgId);
    setSwitching(false);
    if (res.success) {
      setMemberships((prev) => (prev || []).map((m) => ({ ...m, isActiveOrg: m.orgId === orgId })));
      setOpen(false);
      // Naye org ke data ke liye page reload (token badal gaya hai)
      window.location.reload();
    } else {
      setMessage(res.message || 'संस्था परिवर्तन विफल।');
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 hover:border-amber-500/30 transition cursor-pointer"
      >
        <Building2 className="w-3.5 h-3.5 text-amber-400" />
        <div className="text-left hidden sm:block">
          <div className="text-[10px] text-slate-400 leading-none">सक्रिय संस्था</div>
          <div className="text-xs font-semibold text-slate-200 leading-tight max-w-[140px] truncate">
            {active?.orgName || activeOrgName || '—'}
          </div>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 text-[10px] text-slate-400 font-mono uppercase tracking-wider">
            मेरी संस्थाएँ ({memberships.length})
          </div>
          <div className="max-h-72 overflow-y-auto py-1">
            {memberships.map((m) => (
              <button
                key={m.orgId}
                onClick={() => handleSwitch(m.orgId)}
                disabled={switching || m.isActiveOrg}
                className={`w-full text-left px-4 py-2.5 flex items-start justify-between gap-2 transition cursor-pointer ${
                  m.isActiveOrg ? 'bg-amber-500/10' : 'hover:bg-slate-800/60'
                } disabled:cursor-default`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-100 truncate">{m.orgName}</span>
                    {m.isActiveOrg && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {ROLE_LABELS[m.role] || m.role} • {TYPE_LABELS[m.orgType] || m.orgType}
                  </div>
                  <div className="text-[10px]">
                    {m.verificationStatus === 'VERIFIED' ? (
                      <span className="text-emerald-400">✓ सत्यापित</span>
                    ) : m.verificationStatus === 'REJECTED' ? (
                      <span className="text-rose-400">✗ अस्वीकृत</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <Clock3 className="w-3 h-3" /> सत्यापन लंबित
                      </span>
                    )}
                  </div>
                </div>
                {!m.isActiveOrg && <RefreshCw className={`w-3.5 h-3.5 text-slate-500 mt-1 shrink-0 ${switching ? 'animate-spin' : ''}`} />}
              </button>
            ))}
          </div>
          {message && <div className="px-4 py-2 border-t border-slate-800 text-[11px] text-rose-300">{message}</div>}
          <Link
            href="/register?mode=org"
            onClick={() => setOpen(false)}
            className="w-full flex items-center gap-2 px-4 py-2.5 border-t border-slate-800 text-xs text-amber-400 hover:bg-slate-800/60 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> नई संस्था बनाएँ
          </Link>
        </div>
      )}
    </div>
  );
}