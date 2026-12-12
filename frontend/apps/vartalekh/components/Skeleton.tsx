"use client";

// Shared skeleton loaders (showcase-style loading states).
// Replaces the old bare text loaders ("Initializing Workspace…", "Loading…")
// with structure-matching shimmer placeholders so layout doesn't jump when
// data arrives. Pure presentational — safe in client and server trees.

function Bar({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-200/70 ${className}`} />;
}

/** Full dashboard shell skeleton: sidebar block + header + content cards. */
export function DashboardSkeleton({ label = 'लोड हो रहा है…' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row" aria-busy="true" aria-label={label}>
      {/* Sidebar placeholder (desktop) */}
      <aside className="hidden md:flex w-72 shrink-0 flex-col gap-3 border-r border-gray-100 bg-white p-6">
        <Bar className="h-8 w-40" />
        <Bar className="h-3 w-24" />
        <div className="mt-6 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Bar key={i} className="h-11 w-full rounded-2xl" />
          ))}
        </div>
        <div className="mt-auto space-y-3">
          <Bar className="h-16 w-full rounded-2xl" />
          <Bar className="h-11 w-full rounded-xl" />
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-10">
        <div className="mx-auto max-w-6xl">
          <Bar className="h-9 w-64" />
          <Bar className="mt-3 h-4 w-96 max-w-full" />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <Bar className="h-4 w-24" />
                <Bar className="mt-4 h-8 w-32" />
                <Bar className="mt-3 h-3 w-full" />
                <Bar className="mt-2 h-3 w-2/3" />
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <Bar className="h-5 w-48" />
            <div className="mt-5 space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <Bar className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Bar className="h-4 w-1/3" />
                    <Bar className="h-3 w-1/2" />
                  </div>
                  <Bar className="h-8 w-20 rounded-full" />
                </div>
              ))}
            </div>
          </div>
          <p className="mt-8 text-center text-sm font-semibold text-gray-400">{label}</p>
        </div>
      </main>
    </div>
  );
}

/** Editor skeleton: title field + toolbar + writing area. */
export function EditorSkeleton({ label = 'एडिटर लोड हो रहा है…' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row" aria-busy="true" aria-label={label}>
      <aside className="hidden md:flex w-72 shrink-0 flex-col gap-3 border-r border-gray-100 bg-white p-6">
        <Bar className="h-8 w-40" />
        <div className="mt-6 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bar key={i} className="h-11 w-full rounded-2xl" />
          ))}
        </div>
      </aside>
      <main className="flex-1 p-6 md:p-10">
        <div className="mx-auto max-w-4xl">
          <Bar className="h-12 w-full" />
          <Bar className="mt-4 h-6 w-56" />
          <div className="mt-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex gap-2 border-b border-gray-100 pb-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Bar key={i} className="h-8 w-10 rounded-lg" />
              ))}
            </div>
            <div className="mt-6 space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Bar key={i} className={`h-4 ${i % 3 === 2 ? 'w-2/3' : 'w-full'}`} />
              ))}
            </div>
          </div>
          <p className="mt-8 text-center text-sm font-semibold text-gray-400">{label}</p>
        </div>
      </main>
    </div>
  );
}

/** Article page skeleton: hero title + cover + prose lines. */
export function ArticleSkeleton({ label = 'लेख लोड हो रहा है…' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-white" aria-busy="true" aria-label={label}>
      <header className="border-b border-gray-100 bg-gray-50/60 py-16 md:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Bar className="h-4 w-40" />
          <Bar className="mt-8 h-12 w-3/4" />
          <Bar className="mt-3 h-12 w-1/2" />
          <div className="mt-10 flex items-center gap-4 border-y border-gray-200/60 py-6">
            <Bar className="h-12 w-12 rounded-full" />
            <div className="space-y-2">
              <Bar className="h-4 w-32" />
              <Bar className="h-3 w-24" />
            </div>
            <Bar className="ml-auto h-8 w-40 rounded-full" />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Bar className="aspect-[16/9] w-full rounded-[2.5rem]" />
        <div className="mt-10 space-y-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <Bar key={i} className={`h-4 ${i % 4 === 3 ? 'w-5/6' : 'w-full'}`} />
          ))}
        </div>
        <p className="mt-10 text-center text-sm font-semibold text-gray-400">{label}</p>
      </div>
    </div>
  );
}

/** Compact centered loader for small surfaces (cards, modals). */
export function InlineSkeleton({ label = 'लोड हो रहा है…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-16" aria-busy="true" aria-label={label} role="status">
      <div className="flex flex-col items-center gap-4">
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-2.5 w-2.5 animate-bounce rounded-full bg-purple-500"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
        <p className="text-sm font-semibold text-gray-400">{label}</p>
      </div>
    </div>
  );
}
