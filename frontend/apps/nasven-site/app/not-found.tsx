import Link from 'next/link';
import { GLOBAL_FOOTER_DISCLAIMER } from '@/lib/disclaimers';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-24 text-center text-slate-100">
      <p className="font-mono text-xs uppercase tracking-widest text-cyan-300">404</p>
      <h1 className="mt-4 text-3xl font-extrabold text-foreground sm:text-4xl">Page not found</h1>
      <p className="mt-3 max-w-md text-sm text-slate-300">
        The page you are looking for does not exist or has moved. Head back home, or browse our
        products from the ecosystem section.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-foreground"
        >
          Go to homepage
        </Link>
        <Link
          href="/legal/privacy"
          className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
        >
          Privacy Policy
        </Link>
      </div>
      <p className="mt-14 max-w-3xl text-justify text-[11px] leading-relaxed text-slate-500">
        {GLOBAL_FOOTER_DISCLAIMER}
      </p>
    </main>
  );
}
