'use client';

import { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { vedicApi, VedicMuhurta, VastuCrossAnalytics } from '@/lib/vedic-api';
import { MuhurtaTrigunaGrid } from './vedic/muhurta-triguna-grid';
import { PaninianVastuGrid } from './vedic/paninian-vastu-grid';

interface VedicOsViewProps {
  token: string | null;
}

export function VedicOsView({ token }: VedicOsViewProps) {
  const [muhurta, setMuhurta] = useState<VedicMuhurta | null>(null);
  const [vastuAnalytics, setVastuAnalytics] = useState<VastuCrossAnalytics | null>(null);
  const [loading, setLoading] = useState(false);

  const loadVedicData = useCallback(async (isCancelled?: () => boolean) => {
    if (!token) return;
    setLoading(true);
    try {
      const [muhurtaRes, vastuRes] = await Promise.all([
        vedicApi.getCurrentMuhurta(token),
        vedicApi.getVastuCrossAnalytics(token),
      ]);
      if (isCancelled?.()) return;
      if (muhurtaRes.success && muhurtaRes.data?.muhurta) setMuhurta(muhurtaRes.data.muhurta);
      if (vastuRes.success && vastuRes.data?.analytics) setVastuAnalytics(vastuRes.data.analytics);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadVedicData(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [loadVedicData]);

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-surface border border-amber-500/20 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold font-mono tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
              V-OS ENGINE
            </span>
            <h2 className="text-xl font-bold text-foreground font-serif">नवसंगणकः वैदिक एंटरप्राइज ऑपरेटिंग सिस्टम</h2>
          </div>
          <p className="text-xs text-muted mt-1">
            Vedanga Jyotish Kaal-Jnana, Paninian CFG Parser, Samkhya Tri-Guna & Vastu Spatial Mesh
          </p>
        </div>
        <button
          onClick={() => void loadVedicData()}
          disabled={loading}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>रिफ्रेश (Sync Telemetry)</span>
        </button>
      </div>

      {/* Grid 1: Kaal-Jnana Muhurta + Samkhya Tri-Guna */}
      <MuhurtaTrigunaGrid muhurta={muhurta} />

      {/* Grid 2: Paninian Grammar CFG Parser + Vastu Spatial Map */}
      <PaninianVastuGrid token={token} vastuAnalytics={vastuAnalytics} />
    </div>
  );
}
