/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit: Lal Kitab midnight and zero-offset handling.
 *
 * hour/minute/timezoneOffset used to be read with ||, so midnight (0) became
 * noon, minute 0 became 0 anyway but hour 0 was the real bug, and a 0 offset
 * was replaced by the same 0 -- the interesting cases are hour 0 and minute 0
 * and the observer coordinates at 0.
 *
 * Run: npx tsx backend/tests/test-astrology-lalkitab-midnight.ts
 */

import { calculateLalKitab } from '../services/core-api/src/modules/astrology/lalkitab.service';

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

const base = { year: 1990, month: 1, day: 1, timezoneOffset: 5.5, latitude: 28.6139, longitude: 77.209 };

const midnight = calculateLalKitab({ ...base, hour: 0, minute: 0 });
const noon = calculateLalKitab({ ...base, hour: 12, minute: 0 });

check(
  JSON.stringify(midnight.lagna) !== undefined && midnight.planets !== undefined,
  'midnight input produces a full result'
);
check(
  JSON.stringify(midnight.planets) !== JSON.stringify(noon.planets),
  'midnight is not silently treated as noon (house positions differ)'
);

const zeroOffset = calculateLalKitab({ ...base, hour: 0, minute: 0, timezoneOffset: 0 });
check(zeroOffset.planets !== undefined, 'zero timezone offset is accepted');

console.log(`\n===== LALKITAB MIDNIGHT: ${passed} passed, ${failed} failed =====\n`);
if (failed > 0) process.exit(1);
