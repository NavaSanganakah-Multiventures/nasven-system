import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'ok' | 'warn' | 'danger' | 'accent';

/**
 * Status badge (DESIGN.md §4B/§5): text always carries the meaning —
 * color is reinforcement, never the only signal.
 */
export function StatusBadge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  const cls = tone === 'neutral' ? 'ns-badge' : `ns-badge ns-badge-${tone}`;
  return <span className={cls}>{children}</span>;
}
