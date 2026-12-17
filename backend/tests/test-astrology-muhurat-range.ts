/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit: vivah muhurat date-range guards.
 *
 * The service must reject unparseable or reversed ranges instead of silently
 * returning an empty (or nonsensical) list, and it must return one entry per
 * day for a valid range.
 *
 * Run: npx tsx backend/tests/test-astrology-muhurat-range.ts
 */

import { calculateVivahMuhurat } from '../services/core-api/src/modules/astrology/muhurat.service';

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

const boy = { rashiNum: 3, name: 'राम' };
const girl = { rashiNum: 7, name: 'सीता' };
const lat = 28.6139;
const lon = 77.209;

let threwInvalid = false;
try {
  calculateVivahMuhurat(boy, girl, 'not-a-date', '2026-01-10', lat, lon);
} catch {
  threwInvalid = true;
}
check(threwInvalid, 'unparseable start date is rejected');

let threwReversed = false;
try {
  calculateVivahMuhurat(boy, girl, '2026-01-10', '2026-01-01', lat, lon);
} catch {
  threwReversed = true;
}
check(threwReversed, 'end date before start date is rejected');

const days = calculateVivahMuhurat(boy, girl, '2026-01-01', '2026-01-04', lat, lon);
check(days.length === 4, `four-day range returns four entries (got ${days.length})`);
check(
  days.every((d) => typeof d.date === 'string' && Number.isFinite(d.score) && ['Red', 'Yellow', 'Green'].includes(d.color)),
  'every entry has a date, a finite score and a valid colour'
);

console.log(`\n===== MUHURAT RANGE: ${passed} passed, ${failed} failed =====\n`);
if (failed > 0) process.exit(1);
