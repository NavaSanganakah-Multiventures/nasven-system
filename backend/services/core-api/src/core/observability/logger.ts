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

export const logger = {
  info: (event: string, fields?: LogFields) => write('info', event, fields),
  warn: (event: string, fields?: LogFields) => write('warn', event, fields),
  error: (event: string, fields?: LogFields) => write('error', event, fields),
};
