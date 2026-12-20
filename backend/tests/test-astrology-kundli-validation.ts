/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit: kundli save input validation.
 *
 * A saved kundli is later fed back into the calculation engines, so the API
 * must reject wrong types and out-of-range coordinates instead of storing
 * them: latitude 91, longitude 500, a string latitude, a 500-hour timezone or
 * a malformed date would all break later charts.
 *
 * Run: npx tsx backend/tests/test-astrology-kundli-validation.ts
 */

import { validateKundliInput } from '../services/core-api/src/modules/astrology/kundli.service';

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

const valid = {
  name: 'जन्म परीक्षण',
  dateOfBirth: '1990-01-01',
  timeOfBirth: '10:30',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 5.5,
  chartData: {},
};

check(validateKundliInput(valid), 'valid kundli input accepted');
check(!validateKundliInput({ ...valid, name: '   ' }), 'blank name rejected');
check(!validateKundliInput({ ...valid, name: 'x'.repeat(121) }), 'over-long name rejected');
check(!validateKundliInput({ ...valid, dateOfBirth: '01-01-1990' }), 'non-ISO date rejected');
check(!validateKundliInput({ ...valid, timeOfBirth: '25:99' }), 'malformed time rejected');
check(!validateKundliInput({ ...valid, latitude: 91 }), 'latitude above 90 rejected');
check(!validateKundliInput({ ...valid, latitude: -91 }), 'latitude below -90 rejected');
check(!validateKundliInput({ ...valid, longitude: 181 }), 'longitude above 180 rejected');
check(!validateKundliInput({ ...valid, latitude: '28.6' as unknown as number }), 'string latitude rejected');
check(!validateKundliInput({ ...valid, timezone: 500 }), 'out-of-range timezone rejected');
check(!validateKundliInput({ ...valid, timezone: Number.NaN }), 'NaN timezone rejected');
check(!validateKundliInput(null), 'null body rejected');

console.log(`\n===== KUNDLI VALIDATION: ${passed} passed, ${failed} failed =====\n`);
if (failed > 0) process.exit(1);
