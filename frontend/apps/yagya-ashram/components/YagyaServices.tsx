'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Yagya & Anushthan Services
 * Dynamically fetches live services from core-api with canonical offline fallback.
 */

import React, { useState, useEffect } from 'react';
import { Flame, CheckCircle2 } from 'lucide-react';
import { fetchYagyaServices } from '../lib/api';
import {
  type YagyaServiceItem,
  type YagyaFilter,
  CANONICAL_SERVICES,
  mapApiServicesToItems,
} from '../lib/yagya-data';

export { CANONICAL_SERVICES as YAGYA_SERVICES };
export type { YagyaServiceItem };

interface YagyaServicesProps {
  onSelectYagya: (yagyaId: string) => void;
}

const FILTER_TABS: { id: YagyaFilter; label: string }[] = [
  { id: 'all', label: 'समस्त वैदिक विधान' },
  { id: 'daily', label: 'नित्य एवं आत्मबल' },
  { id: 'health', label: 'शांति एवं मानसिक संबल' },
  { id: 'graha', label: 'ग्रह शांति एवं पितृ' },
  { id: 'wealth', label: 'पुरुषार्थ एवं मंगल-वृद्धि' },
];

export function YagyaServices({ onSelectYagya }: YagyaServicesProps) {
  const [filter, setFilter] = useState<YagyaFilter>('all');
  const [services, setServices] = useState<YagyaServiceItem[]>(CANONICAL_SERVICES);

  useEffect(() => {
    let active = true;
    fetchYagyaServices()
      .then((data) => {
        if (active && data.length > 0) {
          setServices(mapApiServicesToItems(data));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const filteredServices = filter === 'all'
    ? services
    : services.filter((s) => s.category === filter);

  return (
    <section id="services" className="py-20 bg-background border-t border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-orange-600/10 border border-orange-500/30 text-orange-400 text-xs font-semibold">
            <Flame className="w-3.5 h-3.5" />
            <span>शास्त्रीय वैदिक विधान</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
            प्रमुख वैदिक यज्ञ एवं अनुष्ठान
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            शास्त्रोक्त विधि, शुद्ध वैदिक समिधा, एवं निष्णात आचार्यों द्वारा आश्रम में संपन्न होने वाले प्रमुख महायज्ञ।
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                aria-pressed={filter === tab.id}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-amber-500 text-accent-contrast shadow-lg shadow-amber-500/20'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-foreground hover:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredServices.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.id}
                className="rounded-2xl bg-surface border border-slate-800 hover:border-amber-500/40 p-5 flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-amber-500/5 group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:bg-amber-500 group-hover:text-accent-contrast transition">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                      वैदिक अनुष्ठान
                    </span>
                  </div>

                  <h3 className="font-serif text-base font-bold text-slate-100 mb-1 group-hover:text-amber-300 transition">
                    {s.name}
                  </h3>
                  <p className="text-[11px] text-amber-200/70 mb-2.5">{s.tagline}</p>

                  <div className="p-2.5 rounded-xl bg-background/40 border border-slate-800/80 mb-3 font-serif text-[10px] text-amber-100/80 italic leading-relaxed">
                    {s.shloka}
                  </div>

                  <p className="text-[11px] text-slate-300 mb-3 leading-relaxed font-sans line-clamp-3">
                    {s.description}
                  </p>

                  <div className="space-y-1 mb-3">
                    {s.benefits.slice(0, 2).map((b, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-[11px] text-slate-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{b}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400 truncate max-w-[100px]">{s.samagri}</span>
                  <button
                    onClick={() => onSelectYagya(s.id)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500 text-amber-300 hover:text-accent-contrast border border-amber-500/30 text-xs font-bold transition cursor-pointer"
                  >
                    संकल्प लें →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
