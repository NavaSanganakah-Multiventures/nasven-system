'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CreditCard, ArrowUpRight, AlertTriangle } from 'lucide-react';
import {
  cancelMySubscription,
  type BillingPaymentItem,
  type BillingSubscriptionItem,
} from '@/lib/billing';

interface Props {
  currentPlan: string;
  subscriptions: BillingSubscriptionItem[];
  recentPayments: BillingPaymentItem[];
  onRefresh: () => void;
}

function formatDate(raw: string | null): string {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('hi-IN');
}

function formatInr(paise: number | string | null): string {
  const n = Number(paise);
  if (!Number.isFinite(n) || n <= 0) return '₹0';
  return `₹${Math.round(n / 100).toLocaleString('en-IN')}`;
}

export default function SubscriptionStatusCard({
  currentPlan,
  subscriptions,
  recentPayments,
  onRefresh,
}: Props) {
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const activeSub = useMemo(
    () => subscriptions.find((s) => s.status === 'ACTIVE' || s.status === 'AUTHENTICATED') || subscriptions[0] || null,
    [subscriptions]
  );

  async function handleCancel(id: string) {
    setCancelling(true);
    setNotice(null);
    try {
      await cancelMySubscription(id);
      setConfirmCancelId(null);
      setNotice('ऑटो-रिन्यूअल बंद कर दिया गया है; वर्तमान अवधि के अंत तक आपका प्लान सक्रिय रहेगा।');
      onRefresh();
    } catch (err) {
      setNotice((err as Error).message || 'सदस्यता रद्द नहीं हो सकी।');
    } finally {
      setCancelling(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-amber-400" />
          <h2 className="text-base font-semibold text-white">सदस्यता एवं भुगतान विवरण</h2>
          <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-amber-300">
            {currentPlan}
          </span>
        </div>

        <Link
          href="/pricing"
          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-accent-contrast hover:bg-amber-400 transition"
        >
          <span>{currentPlan === 'free' ? 'प्लान अपग्रेड करें' : 'सभी योजनाएँ देखें'}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {activeSub ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white capitalize">
              प्लान: {activeSub.plan_name || activeSub.plan_code} ({activeSub.period || 'recurring'})
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
              {activeSub.gateway} · {activeSub.status}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-400">
            <span>राशि: {formatInr(activeSub.amount_paise)}</span>
            <span>प्रारंभ: {formatDate(activeSub.current_start)}</span>
            <span>वैधता / नवीनीकरण: {formatDate(activeSub.current_end)}</span>
          </div>

          {activeSub.status === 'ACTIVE' && !activeSub.cancel_at_period_end ? (
            confirmCancelId === activeSub.id ? (
              <div className="pt-2 flex flex-wrap items-center gap-2 text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>क्या आप आगामी नवीनीकरण बंद करना चाहते हैं?</span>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => void handleCancel(activeSub.id)}
                  className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                >
                  {cancelling ? 'रद्द हो रहा है…' : 'हाँ, बंद करें'}
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setConfirmCancelId(null)}
                  className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                >
                  नहीं
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmCancelId(activeSub.id)}
                className="pt-1 text-[11px] text-rose-400 hover:underline cursor-pointer"
              >
                ऑटो-रिन्यूअल बंद करें
              </button>
            )
          ) : activeSub.cancel_at_period_end ? (
            <p className="text-[11px] text-amber-300">
              आगामी नवीनीकरण बंद है — {formatDate(activeSub.current_end)} तक लाभ जारी रहेंगे।
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-slate-400">
          अभी आप निःशुल्क (Free) टियर का उपयोग कर रहे हैं। अधिक मासिक गणनाओं व API सीमा के लिए Razorpay या Zoho Payments से Pro / Acharya प्लान सक्रिय करें।
        </p>
      )}

      {notice && <p className="text-xs text-emerald-400">{notice}</p>}

      {recentPayments.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
          <p className="text-[11px] font-semibold text-slate-400">हालिया सफल भुगतान</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {recentPayments.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium text-slate-200">{p.plan_code || p.product_ref || p.product_kind}</p>
                  <p className="text-[10px] text-slate-500">
                    {p.gateway} · {formatDate(p.created_at)}
                  </p>
                </div>
                <span className="font-semibold text-amber-300">{formatInr(p.amount_paise)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
