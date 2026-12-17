import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';

/**
 * Shared hero block for SEO landing routes (/free-kundli, /kundli-matching, …).
 * Server component — zero client JS.
 */
export default function SeoLandingHero({
  title,
  highlight,
  description,
  primaryCta,
  primaryHref,
  secondaryCta,
  secondaryHref = '/astrologers',
  points,
}: {
  title: string;
  highlight?: string;
  description: string;
  primaryCta: string;
  primaryHref: string;
  secondaryCta?: string;
  secondaryHref?: string;
  points: string[];
}) {
  return (
    <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/80 to-slate-950 p-6 sm:p-10">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
        <Sparkles className="h-3.5 w-3.5" /> निःशुल्क • प्रमाणिक वैदिक गणना
      </div>
      <h1 className="text-2xl font-bold text-white sm:text-4xl">
        {title} {highlight && <span className="text-amber-300">{highlight}</span>}
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">{description}</p>

      <ul className="mt-5 grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
        {points.map((point) => (
          <li key={point} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            ✓ {point}
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={primaryHref}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-accent-contrast transition hover:bg-amber-400"
        >
          {primaryCta} <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href={secondaryHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-amber-500 hover:text-amber-300"
        >
          {secondaryCta || 'ज्योतिषी से परामर्श बुक करें'}
        </Link>
      </div>
    </section>
  );
}
