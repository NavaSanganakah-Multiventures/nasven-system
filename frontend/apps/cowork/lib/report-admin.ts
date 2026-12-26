/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork failed-send report: user-initiated mail draft, no automatic delivery.
 * Only bounded operational identifiers are included; no raw error, chat,
 * documents, keys, tokens, stack or user identity. A locally generated
 * reference is explicitly not a server-trace identifier.
 */
export const ADMIN_REPORT_TO = 'info@navasanganakah.com';
export type ReportReferenceKind = 'server' | 'local';

export interface AdminReportInput {
  errorCode?: string | null;
  provider?: string | null;
  model?: string | null;
  conversationId?: string | null;
  occurredAt: Date;
  correlationId: string;
  referenceKind: ReportReferenceKind;
}

function identifier(value: string | null | undefined, limit: number, pattern: RegExp): string | null {
  return value && value.length <= limit && pattern.test(value) ? value : null;
}

export function safeReportCode(value: unknown): string {
  return typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(value) ? value : 'UNKNOWN';
}

export function safeReportReference(value: string | null | undefined): string | null {
  return identifier(value, 64, /^[A-Za-z0-9_.-]+$/);
}

export function buildAdminReportMailto(input: AdminReportInput): string {
  const code = safeReportCode(input.errorCode);
  const provider = identifier(input.provider, 40, /^[a-z][a-z0-9_-]*$/);
  const model = identifier(input.model, 80, /^[A-Za-z0-9][A-Za-z0-9_./:@-]*$/);
  const conversationId = safeReportReference(input.conversationId);
  const correlationId = safeReportReference(input.correlationId) ?? 'unavailable';
  const lines = [
    `त्रुटि कोड: ${code}`,
    `समय: ${Number.isFinite(input.occurredAt.getTime()) ? input.occurredAt.toISOString() : 'unavailable'}`,
    ...(provider ? [`चुना AI प्रदाता: ${provider}`] : []),
    ...(model ? [`चुना मॉडल: ${model}`] : []),
    ...(conversationId ? [`वार्तालाप आईडी: ${conversationId}`] : []),
    `${input.referenceKind === 'server' ? 'server request ID' : 'local reference (केवल इस सत्र में)'}: ${correlationId}`,
  ];
  return `mailto:${ADMIN_REPORT_TO}?subject=${encodeURIComponent(`NASVEN Cowork त्रुटि रिपोर्ट — ${code}`)}&body=${encodeURIComponent(lines.join('\n'))}`;
}

export function newCorrelationId(): string {
  try {
    if (typeof crypto !== 'undefined') {
      if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      if (typeof crypto.getRandomValues === 'function') {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        return `report-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
      }
    }
  } catch {
    // Do not substitute a guessable pseudorandom identifier.
  }
  return 'unavailable';
}

/** Snapshot the safe metadata once, before committing a failed bubble.
 * An absent request header is not evidence of a traceable server request. */
export function captureAdminReport(
  error: unknown,
  provider: string | null | undefined,
  model: string | null | undefined,
  conversationId: string | null,
  responseRequestId: string | null = null,
  now = new Date(),
): AdminReportInput {
  const value = error as { code?: unknown; requestId?: unknown; name?: unknown } | null;
  const requestId = safeReportReference(responseRequestId) ??
    (typeof value?.requestId === 'string' ? safeReportReference(value.requestId) : null);
  const code = safeReportCode(value?.code);
  return {
    errorCode: code === 'UNKNOWN' && value?.name === 'AbortError' ? 'AGENT_REQUEST_ABORTED' : code,
    provider, model, conversationId,
    occurredAt: now,
    correlationId: requestId ?? newCorrelationId(),
    referenceKind: requestId ? 'server' : 'local',
  };
}
