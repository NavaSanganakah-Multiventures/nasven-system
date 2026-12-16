/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Minimal 5-field cron matcher for cowork schedules (no new dependency).
 * Fields: minute hour day-of-month month day-of-week (0 and 7 = Sunday).
 * Supports *, lists (a,b), ranges (a-b) and steps (&#42;/n, a-b/n).
 * POSIX dom/dow rule: when both dom and dow are restricted, a date matches
 * when either one matches.
 */

/** Parse one field into the set of matching values, or null when invalid. */
export function parseCronField(field: string, min: number, max: number): Set<number> | null {
  const values = new Set<number>();
  for (const part of field.split(',')) {
    const [rangePart, stepPart] = part.split('/');
    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart)) return null;
      step = Number(stepPart);
      if (step < 1) return null;
    }
    let lo: number;
    let hi: number;
    if (rangePart === '*') {
      lo = min;
      hi = max;
    } else if (/^\d+$/.test(rangePart)) {
      lo = Number(rangePart);
      hi = stepPart !== undefined ? max : lo;
    } else {
      const m = rangePart.match(/^(\d+)-(\d+)$/);
      if (!m) return null;
      lo = Number(m[1]);
      hi = Number(m[2]);
    }
    if (lo < min || hi > max || lo > hi) return null;
    for (let v = lo; v <= hi; v += step) values.add(v);
  }
  return values.size ? values : null;
}

function parseCron(expr: string) {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) return null;
  const minute = parseCronField(fields[0], 0, 59);
  const hour = parseCronField(fields[1], 0, 23);
  const dom = parseCronField(fields[2], 1, 31);
  const month = parseCronField(fields[3], 1, 12);
  const dowRaw = parseCronField(fields[4], 0, 7);
  if (!minute || !hour || !dom || !month || !dowRaw) return null;
  const dow = new Set([...dowRaw].map((v) => (v === 7 ? 0 : v)));
  return { minute, hour, dom, month, dow, domStar: fields[2] === '*', dowStar: fields[4] === '*' };
}

export function cronMatches(expr: string, date: Date): boolean {
  const parsed = parseCron(expr);
  if (!parsed) return false;
  if (!parsed.minute.has(date.getMinutes())) return false;
  if (!parsed.hour.has(date.getHours())) return false;
  if (!parsed.month.has(date.getMonth() + 1)) return false;
  const domHit = parsed.dom.has(date.getDate());
  const dowHit = parsed.dow.has(date.getDay());
  if (parsed.domStar && parsed.dowStar) return true;
  if (parsed.domStar) return dowHit;
  if (parsed.dowStar) return domHit;
  return domHit || dowHit;
}

function sameMinute(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate() &&
    a.getHours() === b.getHours() &&
    a.getMinutes() === b.getMinutes()
  );
}

/**
 * Due = cron matches this minute and it has not already run in this minute.
 * The scheduler ticks every ~30s, so the last_run_at guard prevents doubles.
 */
export function cronExpressionValid(expr: string): boolean {
  return parseCron(expr) !== null;
}

/**
 * Minimum firing interval of an expression must be >= 15 minutes
 * (cost guard: `* * * * *` schedules would burn paid model runs).
 * Scans up to 45 days for the first two firings; fewer than two in that
 * window means the interval is large by construction.
 */
export function cronMinIntervalOk(expr: string): boolean {
  if (!cronExpressionValid(expr)) return false;
  const start = new Date(2026, 0, 1, 0, 0, 0);
  let prev: number | null = null;
  for (let m = 0; m < 45 * 24 * 60; m++) {
    const d = new Date(start.getTime() + m * 60000);
    if (cronMatches(expr, d)) {
      const t = d.getTime();
      if (prev !== null) return t - prev >= 15 * 60000;
      prev = t;
    }
  }
  return true;
}

export function isScheduleDue(
  expr: string,
  now: Date,
  lastRunAt: string | Date | null | undefined
): boolean {
  if (!cronMatches(expr, now)) return false;
  if (!lastRunAt) return true;
  const last = lastRunAt instanceof Date ? lastRunAt : new Date(lastRunAt);
  if (Number.isNaN(last.getTime())) return true;
  return !sameMinute(last, now);
}
