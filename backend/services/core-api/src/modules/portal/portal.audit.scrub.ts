/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Audit metadata scrubbing (Rule 16 §3.2, §6)
 *
 * Split from the audit service so the guard is testable without a database and
 * so nothing secret can reach portal_audit_log.meta_jsonb.
 */

/** Field names that may never carry a value into the trail. */
const BANNED_KEY = /(secret|token|password|cipher|private|key)/i;

/** Replaces the value of any secret-bearing field with a fixed marker. */
export function scrubMeta(
  meta: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!meta) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    out[key] = BANNED_KEY.test(key) ? '[REDACTED]' : value;
  }
  return out;
}
