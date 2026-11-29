'use client';

// Public pricing page: plans (recurring) and reports (one-time).
// Prices come from the database via /api/v1/astrology/plans and
// /api/v1/astrology/billing/products — nothing is hardcoded here.

import { useEffect, useState } from 'react';
import { CheckoutButton } from '../../components/checkout-button';
import { fetchBillingPlans, fetchBillingProducts, type PlanRow, type ProductRow } from '../../lib/billing';

const LEGAL_BASE = 'https://www.navasanganakah.com/en/legal';

const LEGAL_LINKS = [
  { href: `${LEGAL_BASE}/terms`, label: 'Terms of Use' },
  { href: `${LEGAL_BASE}/privacy`, label: 'Privacy Policy' },
  { href: `${LEGAL_BASE}/refund`, label: 'Refund & Cancellation' },
  { href: `${LEGAL_BASE}/shipping`, label: 'Shipping & Delivery' },
  { href: `${LEGAL_BASE}/contact`, label: 'Contact Us' },
];

function rupees(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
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
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-6 py-16 text-white">
      <h1 className="text-3xl font-semibold">Plans and reports</h1>
      <p className="mt-3 max-w-2xl text-sm text-white/60">
        Every item is delivered digitally through this portal. Plans renew automatically until
        cancelled; single reports are charged once. All amounts are shown in Indian Rupees and
        include applicable GST as per the invoice.
      </p>

      {loading && <p className="mt-10 text-sm text-white/50">Loading…</p>}
      {error && (
        <p className="mt-10 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      {plans.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold">Subscription plans</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <article key={plan.name} className="rounded-xl border border-white/10 bg-white/5 p-5">
                <h3 className="font-semibold">{plan.name}</h3>
                <p className="mt-2 text-2xl font-bold">{rupees(plan.amount_paise)}</p>
                <p className="text-xs text-white/50">
                  per {plan.period ?? 'month'} · dashboard {plan.dashboard_limit} · API{' '}
                  {plan.api_limit}
                </p>
                <div className="mt-4">
                  {plan.plan_code && plan.purchasable ? (
                    <CheckoutButton
                      kind="plan"
                      code={plan.plan_code}
                      label="Subscribe"
                    />
                  ) : (
                    <p className="text-xs text-white/40">Not available for online payment yet.</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {products.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-semibold">Single reports</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article
                key={product.product_code}
                className="rounded-xl border border-white/10 bg-white/5 p-5"
              >
                <h3 className="font-semibold">{product.name}</h3>
                {product.description && (
                  <p className="mt-1 text-xs text-white/50">{product.description}</p>
                )}
                <p className="mt-2 text-2xl font-bold">{rupees(product.amount_paise)}</p>
                <div className="mt-4">
                  <CheckoutButton
                    kind="report"
                    code={product.product_code}
                    label="Buy report"
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <p className="mt-14 rounded-xl border border-white/10 bg-white/5 p-5 text-xs leading-relaxed text-white/50">
        RESEARCH OUTPUT NOTICE: This computational output is generated using mathematical
        algorithms based on classical astronomical parameters and statistical probability models.
        It represents theoretical correlations for academic and self-reflective study only and
        should not be treated as a certainty or a substitute for professional advice.
      </p>

      <nav aria-label="Legal" className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/50">
        {LEGAL_LINKS.map((link) => (
          <a key={link.href} href={link.href} className="hover:text-white">
            {link.label}
          </a>
        ))}
      </nav>
    </main>
  );
}
