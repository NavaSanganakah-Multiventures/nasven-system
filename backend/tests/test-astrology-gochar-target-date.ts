/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit: gochar transit target date handling.
 *
 * The HTTP controller validates targetDate, but calculateGochar is also used
 * by the deep-report pipeline, so an invalid date must fall back to "now"
 * instead of producing NaN positions that crash the whole report.
 *
 * Run: npx tsx backend/tests/test-astrology-gochar-target-date.ts
 */

import { calculateGochar } from '../services/core-api/src/modules/astrology/gochar.service';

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

const explicit = calculateGochar({ ...base, targetDate: '2026-12-17T00:00:00.000Z' });
check(
  explicit.transitDate === '2026-12-17T00:00:00.000Z',
  'valid targetDate is used verbatim for the transit positions'
);

const invalid = calculateGochar({ ...base, targetDate: 'not-a-date' });
check(
  Number.isFinite(new Date(invalid.transitDate).getTime()),
  'invalid targetDate falls back to a real date instead of NaN'
);
check(
  Object.values(invalid.gochar).every((body) => Number.isFinite(body.transitNirayana)),
  'every transit body still has a finite longitude with an invalid targetDate'
);

const noTarget = calculateGochar(base);
check(
  Number.isFinite(new Date(noTarget.transitDate).getTime()),
  'missing targetDate defaults to now'
);

console.log(`\n===== GOCHAR TARGET DATE: ${passed} passed, ${failed} failed =====\n`);
if (failed > 0) process.exit(1);
