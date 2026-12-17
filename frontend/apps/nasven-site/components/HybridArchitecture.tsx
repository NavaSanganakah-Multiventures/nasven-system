import { Calculator, Braces, Languages } from 'lucide-react';
import { ClaimLabel } from './ClaimLabel';
import { RESEARCH_OUTPUT_NOTICE } from '@/lib/disclaimers';

/**
 * Developer & architecture transparency section (redesign blueprint):
 * how deterministic computation + LLM synthesis divide the work, so no
 * number in a generated reading is ever invented by a model.
 */
const STEPS = [
  {
    icon: Calculator,
    title: 'Step 1 — Deterministic Math Layer',
    body: 'TypeScript ephemeris and Paninian parser engines, plus the Python FastAPI worker for PDF rendering, compute exact planetary longitudes and grammatical parse trees. The same engines are verified against BPHS invariants in CI — this layer, not a model, does the mathematics.',
  },
  {
    icon: Braces,
    title: 'Step 2 — Structured Context Injection',
    body: 'Verified JSON payloads — chart positions, parse trees, muhurta windows — are passed to model providers through the gated AI gateway (/api/v1/ai/capabilities). The model receives checked facts as context, not raw data to improvise from.',
  },
  {
    icon: Languages,
    title: 'Step 3 — Natural-Language Synthesis',
    body: 'The LLM then renders those verified structures into Hindi, English or Sanskrit explanations. It translates computed results into language; it never fabricates a calculation.',
  },
];

export function HybridArchitecture() {
  return (
    <section id="hybrid-ai" className="py-24 sm:py-32 relative overflow-hidden border-t border-slate-800/80 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-xs font-mono text-cyan-300 uppercase tracking-widest mb-4">
            <span>Developer &amp; Architecture Transparency</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            How our AI works:{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400">
              zero-hallucination hybrid architecture
            </span>
          </h2>
          <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed">
            Deterministic computation first, language second. This is the pipeline behind every
            generated reading on Nasven products.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step) => (
            <div key={step.title} className="p-6 sm:p-8 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-center justify-between mb-5">
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                  <step.icon className="w-5 h-5 text-cyan-400" />
                </div>
                <ClaimLabel status="LIVE" />
              </div>
              <h3 className="text-lg font-bold text-foreground">{step.title}</h3>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-10 mx-auto max-w-4xl text-center text-[11px] leading-relaxed text-slate-500">
          {RESEARCH_OUTPUT_NOTICE}
        </p>
      </div>
    </section>
  );
}
