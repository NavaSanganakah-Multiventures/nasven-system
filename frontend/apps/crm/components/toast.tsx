'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useCrm } from '@/lib/crm-context';

export function Toast() {
  const { toastMessage } = useCrm();

  if (!toastMessage) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-900 text-white text-xs shadow-xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2">
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      <span>{toastMessage}</span>
    </div>
  );
}
