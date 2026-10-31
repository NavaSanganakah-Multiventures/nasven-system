'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, CheckCircle2, Clock3, XCircle, ShieldAlert, RefreshCw, ArrowRight } from 'lucide-react';
import { OrgMembership } from '@/lib/api-client';
import { orgAPI } from '@/lib/api-orgs';
import { useAuth } from '@/components/AuthProvider';
import { useRouter } from 'next/navigation';

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'स्वामी (Owner)',
  ADMIN: 'निदेशक (Admin)',
  MANAGER: 'प्रबंधक (Manager)',
  STAFF: 'आचार्य (Teacher)',
  STUDENT: 'साधक (Student)',
  MEMBER: 'सदस्य (Member)',
};

const TYPE_LABELS: Record<string, string> = {
  SCHOOL: 'विद्यालय',
  GURUKUL: 'गुरुकुल',
  UNIVERSITY: 'विश्वविद्यालय',
  COLLEGE: 'महाविद्यालय',
  BUSINESS: 'संस्थान',
  ENTERPRISE: 'उद्यम',
};

function StatusBadge({ status }: { status: string }) {
  if (status === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
        <CheckCircle2 className="w-3.5 h-3.5" /> सत्यापित (Verified)
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-rose-400 font-mono">
        <XCircle className="w-3.5 h-3.5" /> अस्वीकृत (Rejected)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-mono">
      <Clock3 className="w-3.5 h-3.5" /> सत्यापन लंबित (Pending)
    </span>
  );
}

export default function MyOrganizationsPage() {
  const [memberships, setMemberships] = useState<OrgMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.push('/login');
  }, [isAuthenticated, authLoading, router]);

  useEffect(() => {
    let ignore = false;
    (async () => {
      const res = await orgAPI.myOrgs();
      if (ignore) return;
      if (res.success && Array.isArray(res.data)) setMemberships(res.data);
      else if (!res.success) setError(res.message || 'सूची लोड नहीं हुई।');
      setLoading(false);
    })();
    return () => {
      ignore = true;
    };
  }, []);

  const handleSwitch = async (orgId: string) => {
    setSwitchingId(orgId);
    const res = await orgAPI.switchOrg(orgId);
    setSwitchingId(null);
    if (res.success) {
      router.push('/dashboard');
    } else {
      setError(res.message || 'संस्था परिवर्तन विफल।');
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#060913] text-slate-100 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col p-4 sm:p-8 selection:bg-amber-500 selection:text-slate-950">
      <div className="max-w-3xl w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 border border-amber-500/30">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-100 font-serif">मेरी संस्थाएँ</h1>
              <p className="text-xs text-slate-400">Aap jis-jis org ke member hain, unki poori soochi</p>
            </div>
          </div>
          <Link href="/dashboard" className="text-xs text-amber-400 hover:underline">
            ← Dashboard
          </Link>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{error}</div>
        )}

        <div className="space-y-3">
          {memberships.length === 0 ? (
            <div className="p-10 text-center text-slate-400 text-sm border border-dashed border-slate-800 rounded-2xl">
              Aap abhi kisi संस्था ke sadasy nahi hain.
            </div>
          ) : (
            memberships.map((m) => (
              <div
                key={m.orgId}
                className={`p-5 rounded-2xl border space-y-3 ${
                  m.isActiveOrg
                    ? 'bg-amber-500/5 border-amber-500/40'
                    : 'bg-slate-900/60 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-100">{m.orgName}</h3>
                      {m.isActiveOrg && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-mono border border-amber-500/30">
                          सक्रिय (Active)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      {TYPE_LABELS[m.orgType] || m.orgType} • {ROLE_LABELS[m.role] || m.role}
                    </p>
                  </div>
                  <StatusBadge status={m.verificationStatus} />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
                  <span className="text-[11px] text-slate-500 font-mono">
                    {m.joinedAt ? `जुड़े: ${new Date(m.joinedAt).toLocaleDateString('hi-IN')}` : ''}
                  </span>
                  {!m.isActiveOrg ? (
                    <button
                      onClick={() => handleSwitch(m.orgId)}
                      disabled={switchingId === m.orgId}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      {switchingId === m.orgId ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5" />
                      )}
                      इस संस्था में जाएँ
                    </button>
                  ) : (
                    <span className="text-[11px] text-amber-300 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" /> अभी यही सक्रिय है
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="text-center pt-4">
          <Link
            href="/register?mode=org"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-amber-500/20"
          >
            <Building2 className="w-4 h-4" /> नई संस्था बनाएँ
          </Link>
        </div>
      </div>
    </div>
  );
}