'use client';

// Astrology NASA — API key card (copy button ke saath)

import { useState } from 'react';
import { Copy, Check, KeyRound } from 'lucide-react';

export default function ApiKeyCard({ apiKey }: { apiKey: string | null }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!apiKey) return;
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="rounded-xl border border-amber-500/25 bg-slate-900/60 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-300">
        <KeyRound className="h-4 w-4" /> API कुंजी (x-api-key)
      </div>
      {apiKey ? (
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg bg-slate-950/60 px-3 py-2 font-mono text-xs text-emerald-300">
            {apiKey}
          </code>
          <button
            onClick={copy}
            className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:border-amber-500 hover:text-amber-300"
            title="कॉपी करें"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      ) : (
        <p className="text-xs text-slate-500">कोई API कुंजी नहीं मिली।</p>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
        इस कुंजी को <code className="text-slate-400">x-api-key</code> header में भेजकर किसी भी
        सर्वर/ऐप से गणना API बुलाई जा सकती है। कुंजी गोपनीय रखें।
      </p>
    </div>
  );
}