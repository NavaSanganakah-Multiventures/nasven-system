import type { ReactNode } from 'react';

/** One shell for every account screen: width, card, heading and small print in a
 *  single place, so login, register and password pages cannot drift apart. */
export function AuthShell({
  eyebrow,
  title,
  intro,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-8">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-signal-400">
          {eyebrow}
        </p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight text-mist-100">
          {title}
        </h1>
        {intro ? (
          <p className="mt-3 text-sm leading-relaxed text-mist-400">{intro}</p>
        ) : null}
      </div>

      <div className="rounded-xl border border-ink-700 bg-ink-800/60 p-6">
        {children}
      </div>

      {footer ? (
        <div className="mt-6 text-sm leading-relaxed text-mist-400">
          {footer}
        </div>
      ) : null}

      <p className="mt-10 text-xs leading-relaxed text-mist-400">
        NavaSanganakah Multiventures (OPC) Private Limited · NASVEN
      </p>
    </main>
  );
}
