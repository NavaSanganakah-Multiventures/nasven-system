/**
 * Human labels for the values the core API sends. The portal is a Hindi
 * product surface, so raw enum values (intake, running, ...) are never shown
 * as-is to a client.
 */

export const STAGES = [
  { id: 'intake', label: 'प्राप्त' },
  { id: 'scraping', label: 'स्क्रैपिंग' },
  { id: 'design', label: 'डिज़ाइन' },
  { id: 'development', label: 'डेवलपमेंट' },
  { id: 'review', label: 'समीक्षा' },
  { id: 'live', label: 'लाइव' },
] as const;

const STATUS_LABELS: Record<string, string> = {
  intake: 'प्राप्त',
  scraping: 'स्क्रैपिंग',
  design: 'डिज़ाइन',
  development: 'डेवलपमेंट',
  review: 'समीक्षा',
  live: 'लाइव',
  paused: 'रुका हुआ',
  archived: 'संग्रहीत',
};

const JOB_LABELS: Record<string, string> = {
  queued: 'कतार में',
  running: 'चल रहा है',
  completed: 'पूरा हुआ',
  failed: 'विफल',
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function jobLabel(status: string): string {
  return JOB_LABELS[status] ?? status;
}

/** Index in STAGES, or -1 for states outside the process (paused/archived/unknown). */
export function stageIndex(status: string): number {
  return STAGES.findIndex((s) => s.id === status);
}

const card = 'rounded-2xl border border-line bg-ink-900/70';

export function dateLabel(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('hi-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function isOffProcess(status: string): boolean {
  return status === 'paused' || status === 'archived';
}

export function statusPill(status: string): string {
  return `rounded-full px-2 py-0.5 text-[10px] font-semibold ${
    isOffProcess(status) ? 'bg-line-strong/40 text-mist-300' : 'bg-saffron-500/20 text-saffron-300'
  }`;
}

export function jobStatusClass(status: string): string {
  return status === 'failed' ? 'text-alert-400' : status === 'completed' ? 'text-signal-400' : 'text-saffron-300';
}

/** Shared card class + a safe external link (only http/https from the API). */
export { card };

export function safeHttpUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

/** GitHub repo names are owner/repo; encode each segment into the URL. */
export function githubRepoUrl(repo?: string | null): string | null {
  if (!repo) return null;
  const parts = repo.split('/');
  // Reject dot segments: encodeURIComponent leaves "." untouched, so owner/..
  // would normalize to https://github.com/ and diverge from the shown text.
  if (parts.length !== 2) return null;
  if (!parts.every((p) => /^[A-Za-z0-9._-]+$/.test(p) && p !== '.' && p !== '..')) return null;
  return `https://github.com/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}`;
}
