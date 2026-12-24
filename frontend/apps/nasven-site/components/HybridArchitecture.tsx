import { Calculator, Braces, Languages } from 'lucide-react';
import { RESEARCH_OUTPUT_NOTICE } from '@/lib/disclaimers';

/**
 * Developer & architecture transparency section (redesign blueprint):
 * design principle: separate deterministic computation, structured context
 * and language generation. This is not a guarantee against model errors.
 */
const STEPS = [
  {
    icon: Calculator,
    title: 'Principle 1 — Deterministic Math Layer',
    body: 'Where a source-based calculation or formal parser is available, compute its result separately from the language model. Record inputs, source rules, test coverage and known limitations; do not treat a classical calculation as verified modern observation.',
  },
  {
    icon: Braces,
    title: 'Principle 2 — Structured Context',
    body: 'Pass structured results and relevant source context to the AI layer where supported. Preserve provenance and uncertainty, and distinguish computed values from interpretation.',
  },
  {
    icon: Languages,
    title: 'Principle 3 — Natural-Language Synthesis',
    body: 'Use language models to explain results, with human review and evaluation where appropriate. Models can still make mistakes; separately computed values and source evidence remain the reference.',
  },
];

export function HybridArchitecture() {
  return (
    <section id="hybrid-ai" className="py-24 sm:py-32 relative overflow-hidden border-t border-line/80 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-xs font-mono text-cyan-300 uppercase tracking-widest mb-4">
            <span>Developer &amp; Architecture Transparency</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            How we design AI research workflows:{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400">
              computation and language as separate layers
            </span>
          </h2>
          <p className="mt-4 text-text-soft text-sm sm:text-base leading-relaxed">
            Deterministic computation first, language second. These are design principles for research workflows that combine mathematical methods and AI; they do not certify every product or generated output.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step) => (
            <div key={step.title} className="p-6 sm:p-8 rounded-2xl bg-surface/60 border border-line">
              <div className="flex items-center justify-between mb-5">
                <div className="p-3 rounded-xl bg-background/80 border border-line">
                  <step.icon className="w-5 h-5 text-cyan-400" />
                </div>
                <span role="note" aria-label="Research design principle, not a production status claim" title="Research methodology, not a product release status" className="text-[10px] font-mono uppercase text-text-soft">Design principle</span>
              </div>
              <h3 className="text-lg font-bold text-foreground">{step.title}</h3>
              <p className="mt-3 text-sm text-text-soft leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-10 mx-auto max-w-4xl text-center text-[11px] leading-relaxed text-muted">
          {RESEARCH_OUTPUT_NOTICE}
        </p>
      </div>
    </section>
  );
}
