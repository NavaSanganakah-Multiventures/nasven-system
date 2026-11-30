/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Structured JSON Logger (single-line, PM2 & journal friendly)
 *
 * Every log line carries a timestamp, level, event name and arbitrary fields
 * (request_id, org_id, route, status, duration_ms) so that logs can be
 * filtered with jq/grep and shipped to any collector later.
 */

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogFields {
  [key: string]: string | number | boolean | null | undefined;
}

const write = (level: LogLevel, event: string, fields: LogFields = {}): void => {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    service: 'nasven-core-api',
    ...fields,
  };
  const line = JSON.stringify(payload);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
};

export const maskEmail = (email?: string | null): string => {
  if (!email) return 'redacted';
  const trimmed = String(email).trim();
  const at = trimmed.indexOf('@');
  if (at <= 0 || at === trimmed.length - 1) return 'redacted';
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
};

export const maskIp = (ip?: string | null): string => {
  if (!ip) return 'unknown';
  const trimmed = String(ip).trim();
  if (trimmed.includes('.')) {
    const parts = trimmed.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.x.x`;
  }
  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}:${parts[1]}::*`;
  }
  return 'redacted';
};

const EMAIL_IN_TEXT_RE = /[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;

/** Masks raw email addresses inside error strings (e.g., SMTP 550 responses). */
export const sanitizeLogError = (err: unknown): string => {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.replace(EMAIL_IN_TEXT_RE, (email) => maskEmail(email));
};

export const logger = {
  info: (event: string, fields?: LogFields) => write('info', event, fields),
  warn: (event: string, fields?: LogFields) => write('warn', event, fields),
  error: (event: string, fields?: LogFields) => write('error', event, fields),
};
