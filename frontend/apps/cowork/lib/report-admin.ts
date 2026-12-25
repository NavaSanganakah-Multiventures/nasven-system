/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * "Report to Admin" for Cowork failures — user-initiated mailto only.
 *
 * The report carries ONLY safe operational fields: the server error code,
 * time, provider/model identity when known, the conversation id, and a
 * fresh correlation reference. It never includes chat text, documents,
 * API keys, tokens, or stack traces, and nothing is sent automatically —
 * the user's mail client opens only when they click the report action.
 */

/** Repo-published contact (frontend/apps/cowork/public/.well-known/security.txt). */
export const ADMIN_REPORT_TO = 'info@navasanganakah.com';

export interface AdminReportInput {
  errorCode?: string | null;
  provider?: string | null;
  model?: string | null;
  conversationId?: string | null;
  occurredAt: Date;
  correlationId: string;
}

/** Single-line, length-capped field values (no header/body injection). */
function safeField(value: string | null | undefined, maxLength: number): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
  return cleaned || null;
}

export function buildAdminReportMailto(input: AdminReportInput): string {
  const code = safeField(input.errorCode, 64) ?? 'UNKNOWN';
  const provider = safeField(input.provider, 40);
  const model = safeField(input.model, 80);
  const conversationId = safeField(input.conversationId, 64);
  const correlationId = safeField(input.correlationId, 64) ?? 'unavailable';
  const lines = [
    `त्रुटि कोड: ${code}`,
    `समय: ${input.occurredAt.toISOString()}`,
    ...(provider ? [`AI प्रदाता: ${provider}`] : []),
    ...(model ? [`मॉडल: ${model}`] : []),
    ...(conversationId ? [`वार्तालाप आईडी: ${conversationId}`] : []),
    `correlation: ${correlationId}`,
  ];
  const subject = encodeURIComponent(`NASVEN Cowork त्रुटि रिपोर्ट — ${code}`);
  const body = encodeURIComponent(lines.join('\n'));
  return `mailto:${ADMIN_REPORT_TO}?subject=${subject}&body=${body}`;
}

export function newCorrelationId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through to the guarded fallback below */
  }
  return `report-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
