'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, CreditCard } from 'lucide-react';
import { adminApi, type AdminPaymentsOverview } from '@/lib/admin-api';

export function PaymentsSyncPanel({ token }: { token: string | null }) {
  const [overview, setOverview] = useState<AdminPaymentsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadOverview = useCallback(async (isCancelled?: () => boolean) => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminApi.getPaymentsOverview(token);
      if (isCancelled?.()) return;
      if (res.success && res.data) setOverview(res.data);
    } finally {
      if (!isCancelled?.()) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadOverview(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [loadOverview]);

  const handleSync = async () => {
    if (!token) return;
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await adminApi.syncRazorpayPlans(token);
      if (res.success && res.data) {
        setFeedback({
          ok: true,
          text: `सिंक सफल: ${res.data.pushed} pushed, ${res.data.pulled} pulled, ${res.data.updated} updated`,
        });
        await loadOverview();
      } else {
        setFeedback({
          ok: false,
          text: res.error?.message || 'Razorpay सिंक विफल — कृपया सर्वर पर Razorpay कुंजियाँ जांचें।',
        });
      }
    } catch {
      setFeedback({ ok: false, text: 'Razorpay सिंक अनुरोध विफल रहा।' });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="rounded-2xl bg-surface border border-line/80 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CreditCard className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="text-sm font-bold text-foreground">
              एस्ट्रोलॉजी पेमेंट गेटवे व Razorpay / Zoho प्लान सिंक
            </h3>
            <p className="text-[11px] text-muted">
              डेटाबेस प्लान्स को Razorpay से जोड़ें और सक्रिय सब्सक्रिप्शन की स्थिति देखें।
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSync()}
          disabled={syncing || !token}
          className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'सिंक हो रहा है…' : 'Razorpay प्लान सिंक करें'}</span>
        </button>
      </div>

      {overview && (
        <div className="flex flex-wrap gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-background/60 px-3 py-1.5">
            {overview.gateways.razorpay ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>Razorpay: {overview.gateways.razorpay ? 'सक्रिय' : 'कुंजी शेष'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-background/60 px-3 py-1.5">
            {overview.gateways.zoho ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>
              Zoho Payments: {overview.gateways.zoho ? `सक्रिय (${overview.gateways.zohoEnv})` : 'कुंजी शेष'}
            </span>
          </span>
        </div>
      )}

      {feedback && (
        <p className={`text-xs ${feedback.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
          {feedback.text}
        </p>
      )}

      {loading ? (
        <p className="text-xs text-muted">गेटवे स्थिति लोड हो रही है…</p>
      ) : overview && overview.razorpayPlans.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 pr-3 font-medium">Plan Code</th>
                <th className="py-2 pr-3 font-medium">टियर</th>
                <th className="py-2 pr-3 font-medium">राशि / अवधि</th>
                <th className="py-2 font-medium">Razorpay Plan ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 text-text-soft">
              {overview.razorpayPlans.map((rp) => (
                <tr key={rp.plan_code}>
                  <td className="py-2 pr-3 font-mono text-[11px] text-amber-300">{rp.plan_code}</td>
                  <td className="py-2 pr-3 capitalize">{rp.name}</td>
                  <td className="py-2 pr-3">
                    ₹{Math.round(Number(rp.amount_paise) / 100).toLocaleString('en-IN')} / {rp.period}
                  </td>
                  <td className="py-2 font-mono text-[11px]">
                    {rp.razorpay_plan_id ? (
                      <span className="text-emerald-400">{rp.razorpay_plan_id}</span>
                    ) : (
                      <span className="text-muted">सिंक लंबित (Zoho तैयार)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
