'use client';

// Public pricing page: plans (Monthly/Yearly recurring via Razorpay & Zoho Payments)
// and one-time PDF reports. All prices come dynamically from PostgreSQL.

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Sparkles, FileText, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { CheckoutButton } from '../../components/checkout-button';
import ResearchOutputNotice from '../../components/ResearchOutputNotice';
import { useAuth } from '../../components/AuthProvider';
import {
  fetchBillingCatalog,
  fetchBillingProducts,
  type GatewayAvailability,
  type PlanRow,
  type ProductRow,
} from '../../lib/billing';

const LEGAL_BASE = 'https://www.navasanganakah.com/en/legal';

const LEGAL_LINKS = [
  { href: `${LEGAL_BASE}/terms`, label: 'सेवा की शर्तें (Terms)' },
  { href: `${LEGAL_BASE}/privacy`, label: 'गोपनीयता नीति (Privacy)' },
  { href: `${LEGAL_BASE}/refund`, label: 'रिफ़ंड एवं रद्दीकरण (Refund)' },
  { href: `${LEGAL_BASE}/shipping`, label: 'डिजिटल डिलीवरी नीति (Shipping)' },
  { href: `${LEGAL_BASE}/contact`, label: 'संपर्क करें (Contact)' },
];

const PLAN_TITLES: Record<string, string> = {
  free: 'वैदिक निःशुल्क (Free)',
  pro: 'ज्योतिष प्रो (Pro)',
  acharya: 'ज्योतिष आचार्य (Acharya)',
  enterprise: 'एंटरप्राइज़ (Enterprise)',
};

function rupees(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

function periodLabel(period: string | null): string | null {
  if (!period) return null;
  const p = period.toLowerCase();
  if (p.startsWith('month')) return 'माह';
  if (p.startsWith('year') || p === 'annual') return 'वर्ष';
  if (p.startsWith('quarter')) return 'तिमाही';
  if (p.startsWith('week')) return 'सप्ताह';
  if (p.startsWith('day')) return 'दिन';
  return period;
}

function planPrice(plan: PlanRow): { amount: number; custom: boolean; isFree: boolean } {
  const amount = Number(plan.amount_paise);
  const safe = Number.isFinite(amount) ? amount : 0;
  return { amount: safe, custom: safe < 0, isFree: safe === 0 };
}

export default function PricingPage() {
  const { user, isLoggedIn } = useAuth();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [gateways, setGateways] = useState<GatewayAvailability>({ razorpay: false, zoho: false });
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchBillingCatalog(), fetchBillingProducts()])
      .then(([catalog, productData]) => {
        if (cancelled) return;
        setPlans(catalog.plans);
        setGateways(catalog.gateways);
        setProducts(productData.products);
      })
      .catch((err: Error) => {
        console.error('[astrology] pricing load failed', err);
        if (!cancelled) setError('योजनाएँ अभी लोड नहीं हो सकीं। कृपया पृष्ठ पुनः लोड करें।');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visiblePlans = useMemo(() => {
    const byTier = new Map<string, PlanRow>();
    for (const p of plans) {
      const rowPeriod = p.period?.toLowerCase();
      if (!rowPeriod) {
        if (!byTier.has(p.name)) byTier.set(p.name, p);
        continue;
      }
      if (rowPeriod === cycle || !byTier.has(p.name)) {
        byTier.set(p.name, p);
      }
    }
    return Array.from(byTier.values()).sort((a, b) => Number(a.amount_paise) - Number(b.amount_paise));
  }, [plans, cycle]);

  const hasYearlyOptions = plans.some((p) => p.period?.toLowerCase() === 'yearly');

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 space-y-12 text-white">
      <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/80 to-slate-950 p-6 sm:p-8 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
          <Sparkles className="h-3.5 w-3.5" /> पारदर्शी सदस्यता एवं डिजिटल रिपोर्ट शुल्क
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">योजनाएँ एवं सम्पूर्ण जन्मपत्रिका रिपोर्ट</h1>
        <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-300">
          सभी डिजिटल रिपोर्ट और सदस्यता सेवाएँ इसी पोर्टल पर ऐप के अंदर सुरक्षित Razorpay और Zoho Payments के माध्यम से तुरंत सक्रिय होती हैं। सभी राशियाँ भारतीय रुपये (₹) में हैं।
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
            गेटवे: Razorpay {gateways.razorpay ? '✓' : '·'} | Zoho Payments {gateways.zoho ? '✓' : '·'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-1.5">
            <FileText className="h-3.5 w-3.5 text-amber-400" /> तुरंत कोटा एवं API अनलॉक
          </span>
        </div>
      </section>

      {loading && <p className="text-sm text-slate-400">योजनाएँ व रिपोर्ट सूची लोड हो रही है…</p>}
      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      {visiblePlans.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-bold text-white">मासिक एवं वार्षिक सदस्यता योजनाएँ</h2>
            {hasYearlyOptions && (
              <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950/80 p-1">
                <button
                  type="button"
                  onClick={() => setCycle('monthly')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    cycle === 'monthly' ? 'bg-amber-500 text-accent-contrast' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  मासिक (Monthly)
                </button>
                <button
                  type="button"
                  onClick={() => setCycle('yearly')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    cycle === 'yearly' ? 'bg-amber-500 text-accent-contrast' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  वार्षिक (2 माह बचत)
                </button>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visiblePlans.map((plan) => {
              const price = planPrice(plan);
              const period = periodLabel(plan.period);
              const isCurrent = isLoggedIn && user?.plan?.toLowerCase() === plan.name.toLowerCase();
              const isPopular = plan.name === 'pro' || plan.name === 'acharya';

              return (
                <article
                  key={`${plan.name}-${plan.plan_code ?? 'base'}`}
                  className={`card-vedic p-6 flex flex-col justify-between space-y-5 ${
                    plan.name === 'acharya'
                      ? 'border-amber-400/60 glow-amber-sm'
                      : isPopular
                        ? 'border-amber-500/40'
                        : ''
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-white">
                        {PLAN_TITLES[plan.name] || plan.name}
                      </h3>
                      {isCurrent ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> सक्रिय
                        </span>
                      ) : plan.name === 'acharya' ? (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          श्रेष्ठ
                        </span>
                      ) : null}
                    </div>
                    <p className="text-2xl font-extrabold text-amber-400">
                      {price.custom ? 'कस्टम' : price.isFree ? 'निःशुल्क' : rupees(price.amount)}
                      {period && !price.custom && !price.isFree ? (
                        <span className="text-xs font-normal text-slate-400"> / {period}</span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      डैशबोर्ड: <strong className="text-slate-200">{plan.dashboard_limit.toLocaleString('hi-IN')}</strong>/माह
                      <br />
                      API कॉल: <strong className="text-slate-200">{plan.api_limit.toLocaleString('hi-IN')}</strong>/माह
                    </p>
                  </div>

                  <div>
                    {isCurrent ? (
                      <Link
                        href="/dashboard"
                        className="block w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-center text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        डैशबोर्ड देखें →
                      </Link>
                    ) : price.custom ? (
                      <a
                        href={`${LEGAL_BASE}/contact`}
                        target="_blank"
                        rel="noreferrer"
                        className="block w-full rounded-lg border border-slate-700 px-4 py-2 text-center text-xs font-semibold text-amber-300 hover:border-amber-400"
                      >
                        संपर्क करें →
                      </a>
                    ) : price.isFree ? (
                      <Link
                        href={isLoggedIn ? '/dashboard' : '/login?next=/dashboard'}
                        className="block w-full rounded-lg border border-slate-700 px-4 py-2 text-center text-xs font-semibold text-slate-200 hover:border-amber-500"
                      >
                        {isLoggedIn ? 'डैशबोर्ड पर जाएँ' : 'निःशुल्क शुरू करें →'}
                      </Link>
                    ) : plan.plan_code ? (
                      <CheckoutButton
                        kind="plan"
                        code={plan.plan_code}
                        gateways={gateways}
                        razorpaySynced={Boolean(plan.razorpay_synced)}
                        label="सदस्यता लें →"
                      />
                    ) : (
                      <p className="text-xs text-slate-500">ऑनलाइन भुगतान के लिए शीघ्र उपलब्ध।</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {products.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-xl sm:text-2xl font-bold text-white">एकल जन्मपत्रिका एवं विशेष PDF रिपोर्ट</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article
                key={product.product_code}
                className="card-vedic p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-white">{product.name}</h3>
                  {product.description && (
                    <p className="text-xs text-slate-400 leading-relaxed">{product.description}</p>
                  )}
                  <p className="text-2xl font-extrabold text-amber-400">{rupees(product.amount_paise)}</p>
                </div>
                <div>
                  <CheckoutButton
                    kind="report"
                    code={product.product_code}
                    gateways={gateways}
                    label="रिपोर्ट प्राप्त करें →"
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <ResearchOutputNotice id="pricing-research-notice" />

      <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-800 pt-6 text-xs text-slate-400">
        {LEGAL_LINKS.map((link) => (
          <a key={link.href} href={link.href} target="_blank" rel="noreferrer" className="hover:text-amber-300 transition">
            {link.label}
          </a>
        ))}
      </nav>
    </main>
  );
}
