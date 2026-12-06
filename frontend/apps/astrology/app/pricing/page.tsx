'use client';

// Public pricing page: plans (recurring) and reports (one-time).
// Prices come from the database via /api/v1/astrology/plans and
// /api/v1/astrology/billing/products — nothing is hardcoded here.

import { useEffect, useState } from 'react';
import { Sparkles, FileText, ShieldCheck } from 'lucide-react';
import { CheckoutButton } from '../../components/checkout-button';
import ResearchOutputNotice from '../../components/ResearchOutputNotice';
import {
  fetchBillingPlans,
  fetchBillingProducts,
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

function rupees(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

/**
 * `period` is null in the database for plans that have no billing cycle yet.
 * Printing "प्रति माह" for those invented a monthly price that did not exist.
 */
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

function planPrice(plan: PlanRow): { amount: number; custom: boolean } {
  const amount = Number(plan.amount_paise);
  // A negative amount is the backend's "contact us / custom" marker, not -₹1.
  return { amount: Number.isFinite(amount) ? amount : 0, custom: !Number.isFinite(amount) || amount < 0 };
}

export default function PricingPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchBillingPlans(), fetchBillingProducts()])
      .then(([planRows, productRows]) => {
        if (cancelled) return;
        setPlans(planRows);
        setProducts(productRows);
      })
      .catch((err: Error) => {
        // The billing client throws the backend sentence + HTTP status; that
        // English string must not become the pricing page's error banner.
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 space-y-12 text-white">
      <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/80 to-slate-950 p-6 sm:p-8 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
          <Sparkles className="h-3.5 w-3.5" /> पारदर्शी सदस्यता एवं डिजिटल रिपोर्ट शुल्क
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">योजनाएँ एवं सम्पूर्ण जन्मपत्रिका रिपोर्ट</h1>
        <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-300">
          सभी डिजिटल रिपोर्ट और सदस्यता सेवाएँ इसी पोर्टल के माध्यम से तुरंत प्रदान की जाती हैं। सभी राशियाँ भारतीय रुपये (₹) में हैं और चालान के अनुसार लागू GST शामिल है।
        </p>
        <div className="pt-2 flex flex-wrap gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" /> सुरक्षित ऑनलाइन भुगतान
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-1.5">
            <FileText className="h-3.5 w-3.5 text-amber-400" /> तुरंत PDF एवं API एक्सेस
          </span>
        </div>
      </section>

      {loading && <p className="text-sm text-slate-400">योजनाएँ व रिपोर्ट सूची लोड हो रही है…</p>}
      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      {plans.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-xl sm:text-2xl font-bold text-white">मासिक एवं वार्षिक सदस्यता योजनाएँ</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const price = planPrice(plan);
              const period = periodLabel(plan.period);
              return (
              <article
                key={plan.name}
                className={`card-vedic p-6 flex flex-col justify-between space-y-4 ${
                  plan.name === 'pro' ? 'border-amber-500/50 glow-amber-sm' : ''
                }`}
              >
                <div className="space-y-2">
                  <h3 className="text-lg font-bold capitalize text-white">{plan.name}</h3>
                  <p className="text-2xl font-extrabold text-amber-400">
                    {price.custom ? 'कस्टम' : rupees(price.amount)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {period ? `प्रति ${period} · ` : ''}डैशबोर्ड{' '}
                    {plan.dashboard_limit.toLocaleString('hi-IN')} · API{' '}
                    {plan.api_limit.toLocaleString('hi-IN')}
                  </p>
                </div>
                <div>
                  {price.custom ? (
                    <p className="text-xs text-slate-500">
                      कस्टम योजना —{' '}
                      <a
                        href={`${LEGAL_BASE}/contact`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-400 hover:underline"
                      >
                        हमसे संपर्क करें
                      </a>
                    </p>
                  ) : plan.plan_code && plan.purchasable ? (
                    <CheckoutButton kind="plan" code={plan.plan_code} label="सदस्यता लें →" />
                  ) : (
                    <p className="text-xs text-slate-500">ऑनलाइन भुगतान के लिए अभी उपलब्ध नहीं।</p>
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
