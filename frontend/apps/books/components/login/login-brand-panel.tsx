import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { CIN, LEGAL_NAME } from '@/lib/constants';

const capabilities = [
  'GST invoice engine with a fixed 18% computation.',
  'Soft-delete ledger that preserves every audit trail.',
  'Organization-isolated access for every record.',
  'In-house JWT sessions issued by the NASVEN Core API.',
];

export function LoginBrandPanel() {
  return (
    <section className="relative flex min-h-[auto] flex-col justify-between overflow-hidden border-b border-white/[0.06] px-6 py-8 sm:px-10 lg:min-h-screen lg:border-b-0 lg:border-r lg:px-14 lg:py-12">
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -left-28 top-10 h-96 w-96 rounded-full bg-brass-500/10 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-issued/10 blur-[100px]"
        aria-hidden="true"
      />

      <div className="relative">
        <div className="flex items-center gap-3">
          <BrandMark size={46} />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.34em] text-brass-400/85">
              Nasven
            </p>
            <p className="text-xl font-semibold tracking-tight text-slate-50">Books</p>
          </div>
        </div>

        <div className="mt-12 max-w-xl lg:mt-24">
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-brass-400/75">
            The sovereign finance ledger
          </p>
          <h1 className="mt-4 font-display text-4xl leading-[1.08] tracking-tight text-slate-50 sm:text-5xl lg:text-6xl">
            Every invoice,
            <span className="brass-text block">held to account.</span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
            NASVEN Books unifies GST invoicing, receivables and ledger integrity in one
            organization-isolated workspace — engineered and hosted entirely on our own
            infrastructure.
          </p>
        </div>

        <ul className="mt-9 grid max-w-xl gap-3 sm:grid-cols-2">
          {capabilities.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brass-400/80" />
              {item}
            </li>
          ))}
        </ul>

        <div className="mt-10 hidden items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[11px] text-slate-500 lg:flex">
          <LockKeyhole className="h-4 w-4 text-brass-400/70" />
          <p>
            <span className="font-medium text-slate-300">Zero third-party lock-in.</span> Sessions
            are issued by our in-house authentication engine on the NASVEN VPS.
          </p>
        </div>
      </div>

      <div className="relative mt-10 border-t border-white/[0.06] pt-5 lg:mt-0">
        <p className="text-[10px] uppercase tracking-[0.14em] text-slate-600">{LEGAL_NAME}</p>
        <p className="mt-1 text-[10px] tracking-wide text-slate-700">CIN {CIN}</p>
      </div>
    </section>
  );
}
