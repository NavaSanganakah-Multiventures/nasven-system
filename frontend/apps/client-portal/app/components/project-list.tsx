'use client';

/**
 * Client Portal — project selector list. One item per project; the selected
 * one is marked with aria-current because the list controls the detail panel.
 */

import { Globe } from 'lucide-react';
import type { Project } from '@/lib/api';
import { statusLabel, statusPill } from '@/lib/labels';

export function ProjectList({ projects, selectedId, onSelect }: {
  projects: Project[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul aria-label="आपके projects" className="space-y-3">
      {projects.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => onSelect(p.id)}
            aria-current={selectedId === p.id ? 'true' : undefined}
            className={`w-full rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-400 ${
              selectedId === p.id
                ? 'border-saffron-500/50 bg-saffron-500/10'
                : 'border-white/10 bg-ink-900/70 hover:border-white/25'
            }`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-mist-100">{p.client_name}</span>
              <span className={statusPill(p.status)}>{statusLabel(p.status)}</span>
            </span>
            {p.website_url && (
              <span className="mt-1 flex items-center gap-1.5 text-[11px] text-mist-400">
                <Globe className="h-3 w-3" aria-hidden="true" /> {p.website_url}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
