/**
 * Engagements & pricing (startup-readiness Phase B): the Terms reference a
 * pricing page, so pricing is stated plainly here without invented figures —
 * consumer prices live on the product sites, engagements are quoted per
 * engagement. GST/invoice discipline mirrors legalContent Terms §4.
 */
export function PricingSection() {
  const tiers = [
    {
      name: 'Consumer products',
      detail: 'Nasven Astrology, Yagya Ashram, Vartalekh and Consult',
      price: 'Plans and one-time purchases are shown with price and GST before payment on the product site you are buying from.',
      cta: { label: 'Visit Nasven Astrology', href: 'https://astrology.nasven.com' },
    },
    {
      name: 'Software engagements',
      detail: 'Web platforms, portals and computational tools for institutions',
      price: 'Project-based pricing quoted in a written engagement letter, billed by milestone with GST invoices. Client IP transfers on payment as set out in the Terms.',
      cta: { label: 'Discuss an engagement', href: '#contact' },
    },
    {
      name: 'Institutional & research collaboration',
      detail: 'AI research, deep technology engineering, IKS computing and Sanskrit linguistics',
      price: 'Quoted per engagement after a discovery call — scope, timeline and deliverables recorded in writing before work begins.',
      cta: { label: 'Start a conversation', href: '#contact' },
    },
  ];

  return (
    <section id="pricing" className="py-24 sm:py-32 relative overflow-hidden border-t border-line/80 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-xs font-mono text-cyan-300 uppercase tracking-widest mb-4">
            <span>Engagements &amp; Pricing</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            Transparent pricing,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400">
              invoiced properly
            </span>
          </h2>
          <p className="mt-4 text-text-soft text-sm sm:text-base leading-relaxed">
            Fees are exclusive of GST unless stated otherwise. Every payment is invoiced by
            NavaSanganakah Multiventures (OPC) Private Limited, and refunds follow our{' '}
            <a href="/legal/refund" className="text-cyan-300 underline underline-offset-2 hover:no-underline">Refund &amp; Cancellation Policy</a>.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {tiers.map((tier) => (
            <div key={tier.name} className="p-6 rounded-2xl bg-surface/60 border border-line flex flex-col">
              <h3 className="text-lg font-bold text-foreground">{tier.name}</h3>
              <p className="mt-1 text-xs font-mono uppercase tracking-wider text-cyan-300">{tier.detail}</p>
              <p className="mt-4 flex-1 text-sm text-text-soft leading-relaxed">{tier.price}</p>
              <a
                href={tier.cta.href}
                {...(tier.cta.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-line hover:bg-line-strong text-foreground text-sm font-medium transition-colors"
              >
                {tier.cta.label}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
