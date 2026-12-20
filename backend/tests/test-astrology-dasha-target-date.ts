/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit: dasha target date handling.
 *
 * The HTTP controller validates targetDate, but calculateDasha is also used
 * by the deep-report pipeline, so an invalid date must fall back to "now"
 * instead of NaN (which would mark no dasha active and expand no sub-tree).
 *
 * Run: npx tsx backend/tests/test-astrology-dasha-target-date.ts
 */

import { calculateDasha } from '../services/core-api/src/modules/astrology/dasha.service';

let passed = 0;
let failed = 0;

function check(ok: boolean, label: string) {
  if (ok) {
    console.log(`[PASS] ${label}`);
    passed++;
  } else {
    console.error(`[FAIL] ${label}`);
    failed++;
  }
}

const base = {
  year: 1990,
  month: 1,
  day: 1,
  hour: 10,
  minute: 30,
  timezoneOffset: 5.5,
  latitude: 28.6139,
  longitude: 77.209,
};

const hasActive = (dashas: Array<{ isActive: boolean; sub?: unknown[] }>) =>
  dashas.some((d) => d.isActive);

const explicit = calculateDasha({ ...base, targetDate: '2026-12-17T00:00:00.000Z' }, 'vimshottari');
check(hasActive(explicit.dashas), 'valid targetDate selects an active mahadasha');

const invalid = calculateDasha({ ...base, targetDate: 'not-a-date' }, 'vimshottari');
check(hasActive(invalid.dashas), 'invalid targetDate falls back to now (an active mahadasha exists)');
check(
  invalid.dashas.every((d) => Number.isFinite(new Date(d.start).getTime()) && Number.isFinite(new Date(d.end).getTime())),
  'all dasha boundaries stay finite with an invalid targetDate'
);

const noTarget = calculateDasha({ ...base, year: 2000 }, 'yogini');
check(hasActive(noTarget.dashas), 'missing targetDate defaults to now');

console.log(`\n===== DASHA TARGET DATE: ${passed} passed, ${failed} failed =====\n`);
if (failed > 0) process.exit(1);
