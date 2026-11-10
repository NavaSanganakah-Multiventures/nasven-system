/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-safe error messages
 *
 * Security review L2: controllers returned `err.message` straight to clients,
 * so PostgreSQL errors leaked table/column names and driver internals.
 *
 * `publicErrorMessage()` keeps intentional, human-written messages (validation,
 * business rules) and replaces anything that looks like infrastructure detail
 * with a generic message. The full error is always logged server-side.
 */

const INTERNAL_PATTERNS: RegExp[] = [
  /relation\s+"?[\w.]+"?\s+does not exist/i,
  /column\s+"?[\w.]+"?\s+(of relation|does not exist)/i,
  /duplicate key value violates unique constraint/i,
  /violates (foreign key|check|not-null) constraint/i,
  /invalid input syntax for type/i,
  /syntax error at or near/i,
  /permission denied for (table|relation|sequence|function)/i,
  /null value in column/i,
  /value too long for type/i,
  /current transaction is aborted/i,
  /too many connections/i,
  /ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE/i,
  /getaddrinfo|socket hang up/i,
  /\/[\w./-]+\.(ts|js|mjs|cjs):\d+/,
  /\bat\s+[\w$.]+\s+\(/,
  /pg_|node_modules|postgres|PoolClient/i,
];

const GENERIC_MESSAGE = 'Request could not be processed. Please contact support with the request id.';

/**
 * Returns a message that is safe to show to an API client.
 * Anything resembling an internal/database error is masked.
 */
export function publicErrorMessage(err: unknown, fallback = GENERIC_MESSAGE): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const message = (raw || '').trim();

  if (!message) return fallback;
  if (message.length > 300) return fallback;
  if (INTERNAL_PATTERNS.some((pattern) => pattern.test(message))) return fallback;

  return message;
}
