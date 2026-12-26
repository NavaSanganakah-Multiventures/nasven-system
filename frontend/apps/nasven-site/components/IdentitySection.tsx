'use client';

import { Sparkles, ShieldCheck, Compass, BookOpen, Cpu } from 'lucide-react';

export function IdentitySection() {
  return (
    <section 
      id="identity" 
      className="py-24 sm:py-32 relative bg-background border-t border-line/80 overflow-hidden"
    >
      {/* Decorative Glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-gradient-to-r from-cyan-600/10 via-indigo-600/10 to-purple-600/10 blur-[130px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-indigo-500/30 bg-indigo-950/20 text-xs font-mono text-indigo-300 uppercase tracking-widest mb-4">
            <Compass className="w-3.5 h-3.5 text-indigo-400" />
            <span>Ethos &amp; Heritage</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-foreground tracking-tight">
            Backed by Vision. Grounded in Roots.
          </h2>

          <p className="mt-3 text-lg sm:text-xl font-semibold text-cyan-300">
            &ldquo;Building Digital Futures through Innovation, Intellect, and Timeless Insight.&rdquo;
          </p>

          <p className="mt-2 text-base sm:text-lg text-text-soft leading-relaxed font-normal">
            Our focus is original AI and deep technology research, engineering and product development. Vedic Science and Indian Knowledge Systems remain a core research pillar, with source evidence, hypotheses and evaluated results kept distinct.
          </p>
        </div>

        {/* Central Identity Presentation Box */}
        <div className="mt-14 max-w-4xl mx-auto">
          <div className="relative rounded-2xl bg-gradient-to-b from-surface/90 via-surface-2/95 to-background border border-line p-8 sm:p-12 shadow-2xl shadow-indigo-950/30">
            
            {/* The Etymology Breakdown: Nas + Ven */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch pb-10 border-b border-line">
              
              {/* Root 1: Nas */}
              <div className="p-6 rounded-xl bg-background/70 border border-line/80 hover:border-cyan-500/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">Sanskrit Root 01</span>
                  <span className="text-2xl font-bold font-serif text-cyan-300">&lsquo;Nas&rsquo; (नस्)</span>
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">Our &bull; Collective &bull; Shared</h3>
                <p className="text-sm text-text-soft leading-relaxed font-normal">
                  Symbolizing the collective commonwealth, open connectivity, and technologies engineered for the shared advancement of society.
                </p>
              </div>

              {/* Root 2: Ven */}
              <div className="p-6 rounded-xl bg-background/70 border border-line/80 hover:border-indigo-500/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono uppercase tracking-widest text-indigo-400">Sanskrit Root 02</span>
                  <span className="text-2xl font-bold font-serif text-indigo-300">&lsquo;Ven&rsquo; (वेन्)</span>
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">Visionary &bull; Seer &bull; Perceptive</h3>
                <p className="text-sm text-text-soft leading-relaxed font-normal">
                  Reflecting the visionary consciousness (&quot;Drashta&quot; / The Seer), striving to discern the technological horizon and craft computing architectures that endure.
                </p>
              </div>

            </div>

            {/* Crucial Explicit Statement */}
            <div className="mt-10 text-center sm:text-left flex flex-col sm:flex-row items-center gap-6 p-6 rounded-xl bg-cyan-950/20 border border-cyan-500/30">
              <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/40 text-cyan-400 shrink-0">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div className="flex-1">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-400 mb-1">
                  Legal Accreditation &amp; Corporate Identity
                </div>
                <p className="text-base sm:text-lg text-foreground font-medium leading-relaxed">
                  Nasven is the official technology brand and registered unit of{' '}
                  <span className="sm:whitespace-nowrap font-bold text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-500/40 inline-block">
                    NavaSanganakah Multiventures (OPC) Private Limited
                  </span>.
                </p>
              </div>
            </div>

            {/* Enterprise Principles Grid */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
              <div className="p-4 rounded-xl bg-background/50 border border-line">
                <div className="flex items-center gap-2 text-cyan-400 mb-2 lg:min-h-8">
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-mono uppercase">Technological Sovereignty</span>
                </div>
                <p className="text-xs text-text-soft leading-normal font-normal">
                  Developing original software and researching portable infrastructure, intelligent systems and computational methods. Portability and ownership are engineering goals, not claims that every infrastructure layer is proprietary.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-background/50 border border-line">
                <div className="flex items-center gap-2 text-indigo-400 mb-2 lg:min-h-8">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-mono uppercase">Computational Sanskrit</span>
                </div>
                <p className="text-xs text-text-soft leading-normal font-normal">
                  Researching Paninian formal grammar and Sanskrit computational linguistics for language tooling, parsers and knowledge representation; evaluate results on documented sources and tests.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-background/50 border border-line">
                <div className="flex items-center gap-2 text-purple-400 mb-2 lg:min-h-8">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-mono uppercase">Astronomical Math</span>
                </div>
                <p className="text-xs text-text-soft leading-normal font-normal">
                  Studying classical Jyotish and astronomical texts through source-traceable computational methods, separating historical models and interpretations from independently validated observations.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-background/50 border border-line">
                <div className="flex items-center gap-2 text-emerald-400 mb-2 lg:min-h-8">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-mono uppercase">Digital Integrity</span>
                </div>
                <p className="text-xs text-text-soft leading-normal font-normal">
                  Human expertise, ethical judgement and accountable AI guide our engineering. The cultural values of Dushṭ Sanhār Abhiyan remain part of our heritage; technical claims require their own evidence.
                </p>
              </div>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}
