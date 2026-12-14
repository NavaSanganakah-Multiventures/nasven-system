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
