'use client';

import Link from 'next/link';
import { Trash2, Orbit, FileText, PhoneCall } from 'lucide-react';
import { buildBirthQuery } from '@/lib/birth-query';
import type { SavedKundli } from '@/lib/types';

export default function SavedKundlisSection({
  kundlis,
  deletingId,
  onDelete,
}: {
  kundlis: SavedKundli[];
  deletingId: string | null;
  onDelete: (id: string) => void;
}) {
  return (
    <section className="mt-8">
      <h2 className="mb-4 text-lg font-semibold text-white">सहेजी गई कुंडलियाँ</h2>
      {kundlis.length === 0 ? (
        <p className="text-sm text-slate-500">अभी कोई कुंडली सहेजी नहीं गई है।</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kundlis.map((k) => {
            const qs = buildBirthQuery(k);
            return (
              <div key={k.id} className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/40 p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{k.name}</h3>
                    <button
                      type="button"
                      onClick={() => onDelete(k.id)}
                      disabled={deletingId === k.id}
                      title="कुंडली हटाएँ"
                      className="rounded p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {k.date_of_birth} • {k.time_of_birth}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {k.latitude}°, {k.longitude}° (UTC+{k.timezone})
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-3 text-[11px]">
                  <Link
                    href={`/tools/astro?${qs}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
                  >
                    <Orbit className="h-3 w-3" /> कुंडली
                  </Link>
                  <Link
                    href={`/tools/report?${qs}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
                  >
                    <FileText className="h-3 w-3" /> PDF
                  </Link>
                  <Link
                    href={`/consult?${qs}`}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-amber-300 hover:bg-amber-500/20"
                  >
                    <PhoneCall className="h-3 w-3" /> परामर्श
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
