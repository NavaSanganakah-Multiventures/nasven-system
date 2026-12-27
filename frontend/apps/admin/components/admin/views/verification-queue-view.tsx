'use client';

import { useCallback, useEffect, useState } from 'react';
import { Clock3, CheckCircle2, XCircle, Loader2, Building2 } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';

export interface PendingTenant {
  id: string;
  name: string;
  slug: string;
  org_type: string;
  verification_status: string;
  contact_email: string | null;
  contact_phone: string | null;
  created_at: string;
  owner_email: string | null;
  owner_name: string | null;
}

interface VerificationQueueViewProps {
  token: string;
  onChanged: () => void;
}

/** सत्यापन कतार — PENDING orgs ki superadmin verification (verify/reject) */
export function VerificationQueueView({ token, onChanged }: VerificationQueueViewProps) {
  const [tenants, setTenants] = useState<PendingTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async (isCancelled?: () => boolean) => {
    const res = await adminApi.listPendingTenants(token);
    if (isCancelled?.()) return;
    if (res.success && res.data?.tenants) setTenants(res.data.tenants);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void load(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const handleVerify = async (orgId: string, name: string) => {
    setBusyId(orgId);
    const res = await adminApi.verifyTenant(token, orgId);
    setBusyId(null);
    setMessage(res.success ? `"${name}" सत्यापित हो गई।` : res.message || res.error?.message || 'सत्यापन विफल।');
    await load();
    onChanged();
  };

  const handleReject = async (orgId: string, name: string) => {
    if (!rejectReason.trim()) {
      setMessage('अस्वीकृति का कारण लिखें।');
      return;
    }
    setBusyId(orgId);
    const res = await adminApi.rejectTenant(token, orgId, rejectReason.trim());
    setBusyId(null);
    setRejectingId(null);
    setRejectReason('');
    setMessage(res.success ? `"${name}" अस्वीकृत कर दी गई।` : res.message || res.error?.message || 'विफल।');
    await load();
    onChanged();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <span className="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] font-mono inline-flex items-center gap-1.5">
          <Clock3 className="w-3.5 h-3.5" /> सत्यापन कतार ({tenants.length})
        </span>
      </div>

      {message && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">{message}</div>
      )}

      {loading ? (
        <div className="py-8 flex justify-center">
          <div className="w-6 h-6 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
        </div>
      ) : tenants.length === 0 ? (
        <div className="py-10 text-center text-muted text-xs border border-dashed border-line rounded-2xl">
          कोई लंबित संस्था नहीं — सभी सत्यापित हैं। ✓
        </div>
      ) : (
        <div className="space-y-3">
          {tenants.map((t) => (
            <div key={t.id} className="p-5 rounded-2xl bg-surface/60 border border-line space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-bold text-foreground">{t.name}</h3>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-line text-muted font-mono">{t.org_type}</span>
                  </div>
                  <p className="text-xs text-muted">
                    Owner: {t.owner_name || '—'} ({t.owner_email || '—'})
                  </p>
                  <p className="text-[11px] text-muted">
                    संपर्क: {t.contact_email || '—'} {t.contact_phone ? `• ${t.contact_phone}` : ''}
                  </p>
                  <p className="text-[10px] text-text-soft font-mono">
                    पंजीकृत: {new Date(t.created_at).toLocaleString('hi-IN')}
                  </p>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    onClick={() => handleVerify(t.id, t.name)}
                    disabled={busyId === t.id}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-background text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    {busyId === t.id && rejectingId === null ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    सत्यापित करें
                  </button>
                  <button
                    onClick={() => {
                      setRejectingId(rejectingId === t.id ? null : t.id);
                      setRejectReason('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-line hover:bg-rose-950/40 text-text-soft hover:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    अस्वीकार करें
                  </button>
                </div>
              </div>

              {rejectingId === t.id && (
                <div className="flex items-center gap-2 pt-2 border-t border-line/60">
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="अस्वीकृति का कारण..."
                    className="flex-1 py-2 px-3 rounded-xl bg-background border border-line text-xs text-foreground focus:outline-none focus:border-rose-500/40"
                  />
                  <button
                    onClick={() => handleReject(t.id, t.name)}
                    disabled={busyId === t.id}
                    className="px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-background text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    पुष्टि करें
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}