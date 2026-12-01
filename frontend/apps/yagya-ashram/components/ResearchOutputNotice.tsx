'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Digital Portal — Computational Research Output Notice
 */

import React from 'react';
import { RESEARCH_OUTPUT_NOTICE } from '../lib/disclaimers';

export function ResearchOutputNotice() {
  return (
    <div
      role="note"
      aria-label="वैदिक पञ्चाङ्ग एवं गणना सूचना"
      className="mt-4 rounded-xl border border-amber-500/20 bg-slate-950/70 px-4 py-3 text-[11px] leading-relaxed text-slate-300"
    >
      {RESEARCH_OUTPUT_NOTICE}
    </div>
  );
}
