'use client';

import { useState, useEffect } from 'react';
import { Building2, Check, ChevronDown, Plus, Loader2, ShieldCheck } from 'lucide-react';
import { booksApi } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/components/toast';

interface OrgItem {
  orgId: string;
  orgName: string;
  orgType: string;
  role: string;
  isActiveOrg: boolean;
}

export function OrgSwitcher() {
  const { user, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<OrgItem[]>([]);
  const [creating, setCreating] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');

  const loadOrgs = async () => {
    try {
      setLoading(true);
      const list = await booksApi.listMyOrgs();
      setOrgs(list);
    } catch {
      // Fail silently
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadOrgs();
    }
  }, [user?.orgId]);

  const activeOrg = orgs.find((o) => o.isActiveOrg || o.orgId === user?.orgId) || orgs[0];

  const handleSwitch = async (orgId: string) => {
    if (orgId === user?.orgId) {
      setOpen(false);
      return;
    }
    setSwitching(orgId);
    try {
      await booksApi.switchOrg(orgId);
      toast({ title: 'संस्था बदली गई', description: 'सक्रिय संस्था सफलतापूर्वक बदल दी गई है।', tone: 'success' });
      setOpen(false);
      await refreshProfile();
      window.location.reload();
    } catch (err: any) {
      toast({ title: 'त्रुटि', description: err.message || 'संस्था बदलने में विफल।', tone: 'error' });
    } finally {
      setSwitching(null);
    }
  };

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setCreating(true);
    try {
      const res = await booksApi.ensureBusinessOrg(newOrgName.trim());
      toast({ title: 'व्यापार खाता तैयार', description: `${res.orgName} सफलतापूर्वक सक्रिय हो गया।`, tone: 'success' });
      setNewOrgName('');
      setOpen(false);
      await refreshProfile();
      window.location.reload();
    } catch (err: any) {
      toast({ title: 'त्रुटि', description: err.message || 'नया व्यापार बनाने में विफल।', tone: 'error' });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadOrgs();
        }}
        className="flex h-9 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-2.5 text-xs text-slate-200 transition-colors hover:border-brass-400/30 hover:bg-white/[0.05]"
        aria-label="Switch organization"
      >
        <Building2 className="h-3.5 w-3.5 text-brass-400" />
        <span className="max-w-[130px] truncate font-medium">
          {activeOrg?.orgName || 'व्यापार खाता'}
        </span>
        <span className="rounded bg-brass-400/10 px-1.5 py-0.5 text-[9px] font-semibold text-brass-300">
          {user?.role || 'STUDENT'}
        </span>
        <ChevronDown className="h-3 w-3 text-slate-500" />
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
            aria-label="Close"
          />
          <div className="absolute right-0 top-11 z-50 w-72 overflow-hidden rounded-xl border border-white/[0.09] bg-ink-900/95 shadow-2xl backdrop-blur-xl">
            <div className="border-b border-white/[0.07] px-3.5 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                आपकी संस्थाएं एवं व्यापार
              </p>
            </div>

            <div className="max-h-56 overflow-y-auto p-1.5">
              {loading && orgs.length === 0 ? (
                <div className="flex items-center justify-center p-4">
                  <Loader2 className="h-4 w-4 animate-spin text-brass-400" />
                </div>
              ) : (
                orgs.map((o) => {
                  const isCurrent = o.orgId === user?.orgId || o.isActiveOrg;
                  return (
                    <button
                      key={o.orgId}
                      type="button"
                      onClick={() => handleSwitch(o.orgId)}
                      disabled={switching !== null}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        isCurrent
                          ? 'bg-brass-400/10 text-brass-200 font-medium'
                          : 'text-slate-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate font-medium">{o.orgName}</p>
                        <p className="text-[10px] text-slate-500 flex items-center gap-1">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          {o.role} · {o.orgType}
                        </p>
                      </div>
                      {switching === o.orgId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-brass-400" />
                      ) : isCurrent ? (
                        <Check className="h-3.5 w-3.5 text-brass-400 shrink-0" />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-white/[0.07] p-2 bg-white/[0.01]">
              <form onSubmit={handleCreateBusiness} className="space-y-2">
                <input
                  type="text"
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="नया व्यापार नाम दर्ज करें..."
                  className="w-full rounded-md border border-white/[0.1] bg-black/40 px-2 py-1 text-xs text-white placeholder-slate-500 outline-none focus:border-brass-400"
                />
                <button
                  type="submit"
                  disabled={creating || !newOrgName.trim()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-md bg-brass-400/20 px-2 py-1.5 text-xs font-semibold text-brass-200 transition-colors hover:bg-brass-400/30 disabled:opacity-50"
                >
                  {creating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                  <span>व्यापार खाता बनाएं (OWNER)</span>
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
