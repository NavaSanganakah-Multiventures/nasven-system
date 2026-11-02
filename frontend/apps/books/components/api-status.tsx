'use client';

import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { booksApi } from '@/lib/api';

type ApiState = 'checking' | 'online' | 'offline';

export function ApiStatus({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<ApiState>('checking');
  const [detail, setDetail] = useState('Checking NASVEN Core API');

  const check = useCallback(async () => {
    try {
      const health = await booksApi.health();
      if (health.status === 'UP') {
        setState('online');
        setDetail(
          health.environment
            ? `Core API online · ${health.environment}`
            : 'Core API online'
        );
      } else {
        setState('offline');
        setDetail('Core API reports a degraded state');
      }
    } catch {
      setState('offline');
      setDetail('Core API is unreachable');
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void check(), 0);
    const interval = window.setInterval(() => void check(), 60_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [check]);

  return (
    <button
      type="button"
      onClick={() => void check()}
      title={detail}
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-wide transition-colors',
        state === 'online' && 'border-paid/25 bg-paid/[0.07] text-paid/90 hover:bg-paid/10',
        state === 'offline' && 'border-danger/25 bg-danger/[0.07] text-danger/90 hover:bg-danger/10',
        state === 'checking' && 'border-white/10 bg-white/[0.03] text-slate-500'
      )}
      aria-label={`${detail}. Click to re-check.`}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          state === 'online' && 'animate-[pulse-ring_2.4s_ease-in-out_infinite] bg-paid',
          state === 'offline' && 'bg-danger',
          state === 'checking' && 'animate-pulse bg-slate-500'
        )}
        aria-hidden="true"
      />
      {compact ? null : (
        <span className="hidden sm:inline">
          {state === 'online' ? 'Core API Online' : state === 'offline' ? 'Core API Offline' : 'Checking API'}
        </span>
      )}
      {compact ? (
        <span className="sm:hidden">
          {state === 'online' ? 'Online' : state === 'offline' ? 'Offline' : 'Checking'}
        </span>
      ) : null}
    </button>
  );
}
