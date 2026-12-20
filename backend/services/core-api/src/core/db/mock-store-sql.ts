/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * SQL-shape helpers for the in-memory mock database.
 *
 * Kept out of mock-store.ts so the store stays within Rule 12, and pure so the
 * emulation can be unit-tested without touching the singleton.
 */

/**
 * Applies generic `col = $n` assignments from an UPDATE's SET clause to a
 * mock row. Bespoke handlers in mock-store run first; this covers the common
 * update shape for tables without one (mirrors the earlier special cases).
 */
export function applyGenericUpdate(target: Record<string, any>, sql: string, params: unknown[]): void {
  const setMatch = sql.match(/\bSET\b([\s\S]*?)\bWHERE\b/i);
  if (!setMatch) return;
  // Plain `col = $n` assignments, plus `col = COALESCE($n, col)` which only
  // overwrites when the parameter is non-null (EXCLUDED.* upsert shape is
  // handled by the INSERT conflict path, not here).
  for (const m of setMatch[1].matchAll(/(\w+)\s*=\s*(?:COALESCE\(\$(\d+)\s*,[^)]*\)|\$(\d+))/g)) {
    const isCoalesce = m[2] !== undefined;
    const val = params[Number(isCoalesce ? m[2] : m[3]) - 1];
    if (val === undefined) continue;
    if (isCoalesce && val === null) continue;
    target[m[1].toLowerCase()] = val;
  }
  // `col = CURRENT_TIMESTAMP` assignments (e.g. the step-up freshness mark on
  // user_sessions) must be visible to later reads in mock mode, like Postgres.
  for (const m of setMatch[1].matchAll(/(\w+)\s*=\s*CURRENT_TIMESTAMP\b/gi)) {
    target[m[1].toLowerCase()] = new Date().toISOString();
  }
}

/** Fallback conflict keys when the SQL has `ON CONFLICT` without a target. */
const IMPLICIT_CONFLICT_KEYS: Record<string, string[]> = {
  users: ['email'],
  organization_members: ['org_id', 'user_id'],
  organization_subscriptions: ['org_id'],
  organization_smtp_settings: ['org_id'],
  astrology_api_keys: ['user_id'],
  workspaces: ['org_id', 'slug'],
  razorpay_webhook_events: ['event_id'],
  zoho_webhook_events: ['event_id'],
  billing_invoices: ['org_id', 'invoice_number'],
};

const cleanCol = (col: string) => col.trim().replace(/["'`]/g, '').toLowerCase();

/**
 * Mirrors `ON CONFLICT [(cols)]`: explicit target columns when present,
 * otherwise the table's implicit unique key. Comparing every inserted column
 * would miss upserts whose payload differs but whose key repeats.
 */
export function findConflictRecord(
  table: Map<string, any>,
  tableName: string,
  record: Record<string, any>,
  targetCols: string[] = []
): any | null {
  const keys = targetCols.length > 0 ? targetCols.map(cleanCol) : IMPLICIT_CONFLICT_KEYS[tableName];
  if (!keys || keys.length === 0) return null;
  for (const row of table.values()) {
    // PostgreSQL unique indexes treat NULLs as distinct: a null/undefined key
    // never conflicts (multiple rows may carry it), so require real values.
    const matches = keys.every(
      (key) => row[key] != null && record[key] != null && String(row[key]) === String(record[key])
    );
    if (matches) return row;
  }
  return null;
}

/** Extracts the conflict target from `ON CONFLICT (a, b)` (empty = implicit). */
export function parseConflictTarget(sql: string): string[] {
  const match = sql.match(/ON\s+CONFLICT\s*\(([^)]*)\)/i);
  if (!match) return [];
  return match[1].split(',').map(cleanCol).filter(Boolean);
}

export function isDoNothing(sql: string): boolean {
  return /\bDO\s+NOTHING\b/i.test(sql);
}

function serializedValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function likePatternToRegExp(pattern: string, ignoreCase: boolean): RegExp {
  let source = '^';
  // PostgreSQL LIKE: '%' matches any run, '_' one char, '\' escapes the next
  // char literally (default ESCAPE). DotAll ('s') so % and _ cross newlines.
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === '\\' && i + 1 < pattern.length) {
      source += pattern[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } else if (char === '%') source += '.*';
    else if (char === '_') source += '.';
    else source += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  source += '$';
  return new RegExp(source, (ignoreCase ? 'i' : '') + 's');
}

/**
 * Matches one WHERE/DELETE parameter against a mock row.
 * `LIKE`/`ILIKE` patterns are matched against serialized column values, so a
 * JSONB payload stored as an object can be found by `%pay_IDEMP%` exactly as
 * PostgreSQL matches `payload::text`. Other parameters keep equality matching.
 */
export function rowMatchesParam(
  sql: string,
  paramIndex: number,
  param: unknown,
  row: Record<string, any>
): boolean {
  const values = Object.values(row);
  // `col = NULL` is never true in PostgreSQL (use IS NULL, which carries no
  // parameter). Matching any row that merely contains a null field would
  // select/delete the wrong row, so a null param matches nothing.
  if (param === null || param === undefined) return false;
  if (typeof param === 'object') {
    return values.some((value) => serializedValue(value) === serializedValue(param));
  }

  const likeMatch = sql.match(new RegExp(`\\b(I?LIKE)\\s+\\$${paramIndex}\\b`, 'i'));
  if (likeMatch && typeof param === 'string') {
    const pattern = likePatternToRegExp(param, likeMatch[1].toUpperCase() === 'ILIKE');
    return values.some((value) => pattern.test(serializedValue(value)));
  }

  return values.some((value) => value === param || String(value) === String(param));
}

/**
 * Emulates `SELECT ..., COUNT(*) ... [GROUP BY cols]`.
 * Real PostgreSQL returns the grouped columns alongside the count; the old
 * mock returned only `{ count }`, so `row.source === 'dashboard'` never
 * matched and quota usage always read as zero in dev/mock runs.
 * Returns null when the query is not a COUNT(*) select.
 */
export function projectCountRows(sql: string, rows: any[]): any[] | null {
  if (!/COUNT\s*\(\s*\*\s*\)/i.test(sql)) return null;

  const groupMatch = sql.match(/GROUP\s+BY\s+([\w\s,."]+?)(?:\s+ORDER\s+BY|\s+LIMIT|\s*$)/i);
  if (!groupMatch) return [{ count: rows.length }];

  const groupCols = groupMatch[1]
    .split(',')
    // Strip any table qualifier (`t.col` -> `col`) so grouping reads the
    // mock row's own column instead of collapsing everything into one group.
    .map((col) => cleanCol(col.split('.').pop() ?? col))
    .filter(Boolean);

  const groups = new Map<string, Record<string, any>>();
  for (const row of rows) {
    const key = groupCols.map((col) => String(row[col])).join('\u0001');
    let group = groups.get(key);
    if (!group) {
      group = {};
      for (const col of groupCols) group[col] = row[col];
      group.count = 0;
      groups.set(key, group);
    }
    group.count += 1;
  }
  return Array.from(groups.values());
}
