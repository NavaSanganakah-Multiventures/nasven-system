'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Authentic Parashari Shadbala Visualizer
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { Award, CheckCircle2, XCircle } from 'lucide-react';

export interface ShadbalaBodyData {
  name: string;
  sthana_bala: number;
  dig_bala: number;
  kala_bala: number;
  cheshta_bala: number;
  naisargika_bala: number;
  drik_bala: number;
  total_virupas: number;
  total_rupas: number;
  required_rupas?: number;
  is_strong?: boolean;
  ishta_phala?: number;
  kashta_phala?: number;
}

export interface ShadbalaVisualizerProps {
  data: Record<string, ShadbalaBodyData>;
}

export default function ShadbalaVisualizer({ data }: ShadbalaVisualizerProps) {
  if (!data || Object.keys(data).length === 0) return null;

  const order = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
        <h3 className="flex items-center gap-2 text-base font-semibold text-white">
          <Award className="h-5 w-5 text-amber-400" /> षड्बल सारांश (Parashari 6-Fold Planetary Strength)
        </h3>
        <span className="text-xs text-slate-400">मापक: 60 विरूपा = 1 रूपा</span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {order.map((key) => {
          const p = data[key];
          if (!p) return null;

          const req = p.required_rupas ?? 5.0;
          const isStrong = p.is_strong ?? p.total_rupas >= req;
          const pct = Math.min(100, Math.round((p.total_rupas / req) * 100));

          return (
            <div
              key={key}
              className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-4 transition hover:border-slate-700"
            >
              <div className="mb-2 flex items-center justify-between">
                <h4 className="font-semibold text-white">{p.name}</h4>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isStrong
                      ? 'border border-emerald-500/30 bg-emerald-950/40 text-emerald-300'
                      : 'border border-red-500/30 bg-red-950/40 text-red-300'
                  }`}
                >
                  {isStrong ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {isStrong ? 'बली (Strong)' : 'हीनबली (Weak)'}
                </span>
              </div>

              {/* Progress bar */}
              <div className="mb-3">
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>प्राप्त रूपा: <b className="text-amber-300 font-mono">{p.total_rupas}</b></span>
                  <span>अपेक्षित: <span className="font-mono">{req}</span></span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isStrong ? 'bg-emerald-400' : 'bg-red-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* 6 Sub-Balas Grid */}
              <div className="grid grid-cols-3 gap-1.5 rounded bg-white/[0.02] p-2 text-[10px] text-slate-300">
                <div>स्थान: <span className="font-mono text-slate-200">{p.sthana_bala}</span></div>
                <div>दिक: <span className="font-mono text-slate-200">{p.dig_bala}</span></div>
                <div>काल: <span className="font-mono text-slate-200">{p.kala_bala}</span></div>
                <div>चेष्टा: <span className="font-mono text-slate-200">{p.cheshta_bala}</span></div>
                <div>नैसर्गिक: <span className="font-mono text-slate-200">{p.naisargika_bala}</span></div>
                <div>दृग: <span className="font-mono text-slate-200">{p.drik_bala}</span></div>
              </div>

              {(p.ishta_phala !== undefined || p.kashta_phala !== undefined) && (
                <div className="mt-2 flex justify-between text-[11px] text-slate-400 border-t border-slate-800/60 pt-1.5">
                  <span>इष्ट फल: <b className="text-emerald-400">{p.ishta_phala ?? 0}</b></span>
                  <span>कष्ट फल: <b className="text-rose-400">{p.kashta_phala ?? 0}</b></span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

