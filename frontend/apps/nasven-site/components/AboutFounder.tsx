import { ABOUT_NASVEN } from '@/lib/disclaimers';
import { ENTITY } from '@/components/legalContent';

/**
 * About + founder section (startup-readiness Phase B): the company story and
 * the DPIIT-recognized-startup identity in one place. Facts are limited to
 * the registered particulars in legalContent (CIN, DPIIT, incorporation).
 */
export function AboutFounder() {
  const facts = [
    { label: 'Legal name', value: ENTITY.name },
    { label: 'CIN', value: ENTITY.cin },
    { label: 'DPIIT recognition', value: `${ENTITY.dpiit} (DPIIT-recognized startup)` },
    { label: 'Incorporated', value: ENTITY.incorporated },
    { label: 'Industry (NIC)', value: '62011 — Software development & product engineering' },
    { label: 'Registered office', value: ENTITY.registeredOffice },
  ];

  return (
    <section id="about" className="py-24 sm:py-32 relative overflow-hidden border-t border-line/80 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-xs font-mono text-cyan-300 uppercase tracking-widest mb-4">
            <span>About NASVEN</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            Original AI and deep technology research,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400">
              grounded in evidence and engineering
            </span>
          </h2>
          <p className="mt-4 text-base text-text-soft leading-relaxed">Our primary mission is original research, engineering and product development in AI and deep technology. Vedic Science and Indian Knowledge Systems are a core, continuing research pillar. We distinguish source-based computational work and research hypotheses from independently established scientific evidence.</p>
          <p className="mt-4 text-base text-text-soft leading-relaxed">{ABOUT_NASVEN}</p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 p-6 sm:p-8 rounded-2xl bg-surface/60 border border-line">
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-300">Founder &amp; Director</div>
            <h3 className="mt-3 text-2xl font-bold text-foreground">Acharya Pandit Dheerendra Tripathi</h3>
            <p className="mt-3 text-sm text-text-soft leading-relaxed">
              Founder and Director of NavaSanganakah Multiventures (OPC) Private Limited. His work centres on
              computational Vedic astrology, Paninian linguistics and Indian Knowledge Systems, with a focus on
              original research, software engineering and developing useful products.
            </p>
            <p className="mt-4 text-sm text-muted">
              Reach the company through the contact section below, or write to{' '}
              <a href="mailto:info@navasanganakah.com" className="text-cyan-300 underline underline-offset-2 hover:no-underline">info@navasanganakah.com</a>.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {facts.map((fact) => (
              <div key={fact.label} className="p-4 rounded-xl bg-background/80 border border-line">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted">{fact.label}</div>
                <div className="mt-1 text-sm font-semibold text-foreground">{fact.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
