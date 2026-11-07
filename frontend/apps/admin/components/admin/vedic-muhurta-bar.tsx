'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, Sun, RefreshCw } from 'lucide-react';
import { vedicApi, VedicMuhurta } from '@/lib/vedic-api';

interface VedicMuhurtaBarProps {
  token: string | null;
}

const CHOGHADIYA_LABELS: Record<string, { hi: string; isGood: boolean; color: string }> = {
  AMRIT: { hi: 'अमृत', isGood: true, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  SHUBH: { hi: 'शुभ', isGood: true, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  LABH: { hi: 'लाभ', isGood: true, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  CHAR: { hi: 'चर', isGood: true, color: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  ROG: { hi: 'रोग', isGood: false, color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' },
  KAAL: { hi: 'काल', isGood: false, color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' },
  UDVEG: { hi: 'उद्वेग', isGood: false, color: 'text-orange-400 bg-orange-500/10 border-orange-500/30' },
};

const HORA_LABELS: Record<string, string> = {
  SURYA: 'सूर्य (Sun)',
  CHANDRA: 'चन्द्र (Moon)',
  MANGAL: 'मंगल (Mars)',
  BUDHA: 'बुध (Mercury)',
  GURU: 'गुरु (Jupiter)',
  SHUKRA: 'शुक्र (Venus)',
  SHANI: 'शनि (Saturn)',
};

export function VedicMuhurtaBar({ token }: VedicMuhurtaBarProps) {
  const [muhurta, setMuhurta] = useState<VedicMuhurta | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    let ignore = false;

    async function load() {
      setLoading(true);
      try {
        const res = await vedicApi.getCurrentMuhurta(token as string);
        if (!ignore && res.success && res.data?.muhurta) {
          setMuhurta(res.data.muhurta);
        }
      } catch {
        // Ignored in bar
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    const interval = setInterval(load, 60000);
    return () => {
      ignore = true;
      clearInterval(interval);
    };
  }, [token]);

  if (!muhurta) return null;

  const choghadiyaMeta = CHOGHADIYA_LABELS[muhurta.choghadiya] || {
    hi: muhurta.choghadiya,
    isGood: muhurta.isAuspicious,
    color: 'text-slate-300 bg-slate-800 border-slate-700',
  };

  const handleManualRefresh = async () => {
    if (!token || loading) return;
    setLoading(true);
    try {
      const res = await vedicApi.getCurrentMuhurta(token);
      if (res.success && res.data?.muhurta) setMuhurta(res.data.muhurta);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2.5">
      {/* Auspicious Choghadiya Badge */}
      <div
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${choghadiyaMeta.color}`}
        title={`चौघड़िया: ${choghadiyaMeta.hi} (${muhurta.choghadiya}) | स्कोर: ${muhurta.suitabilityScore}%`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0 animate-pulse" />
        <span className="font-bold">{choghadiyaMeta.hi}</span>
        <span className="text-[10px] opacity-80 uppercase">({muhurta.choghadiya})</span>
      </div>

      {/* Planetary Hora Lord */}
      <div
        className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-mono"
        title={`होरा अधिपति: ${HORA_LABELS[muhurta.horaLord] || muhurta.horaLord}`}
      >
        <Sun className="w-3.5 h-3.5 text-purple-400" />
        <span className="text-[11px]">होरा: {HORA_LABELS[muhurta.horaLord] || muhurta.horaLord}</span>
      </div>

      {/* Suitability Score Indicator */}
      <div
        className={`hidden lg:flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-mono ${
          muhurta.isAuspicious
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
            : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
        }`}
      >
        <span>शुभता: {muhurta.suitabilityScore}%</span>
      </div>

      {/* Manual refresh button */}
      <button
        onClick={handleManualRefresh}
        disabled={loading}
        title="ताज़ा करें (Refresh Vedic Muhurta)"
        className="p-1 rounded-md text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
      </button>
    </div>
  );
}
