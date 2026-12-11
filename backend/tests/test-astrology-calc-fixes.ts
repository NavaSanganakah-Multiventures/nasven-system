/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression tests for astrology calculation bug fixes.
 *
 * Run: npx tsx backend/tests/test-astrology-calc-fixes.ts
 */

import assert from 'node:assert/strict';
import { normalizeAngle } from '../services/core-api/src/modules/astrology/engine/astro-engine-core';
import { calculateSadeSatiLifecycle } from '../services/core-api/src/modules/astrology/engine/sadesati-logic';
import { analyzeManglikDosha } from '../services/core-api/src/modules/astrology/engine/doshas-logic';
import { calculateSankranti } from '../services/core-api/src/modules/astrology/sankranti.service';
import { calculateNumerology } from '../services/core-api/src/modules/astrology/numerology.service';
import { findDateFromCriteria } from '../services/core-api/src/modules/astrology/engine/reverse-engine';
import { calculateAdvancedMuhurtaService } from '../services/core-api/src/modules/astrology/muhurat-advanced.service';

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  console.log(`[PASS] ${name}`);
  passed++;
}

test('normalizeAngle(-1e-16) clamps below 360', () => {
  const deg = normalizeAngle(-1e-16);
  assert.ok(deg >= 0 && deg < 360, `Expected [0, 360), got ${deg}`);
});

test('calculateSadeSatiLifecycle produces exact non-negative pre-1900 Saturn sign cycle', () => {
  // For birthYear=1890, birthSaturnRashi = ((-5 + 8) mod 12) + 1 = 4; Moon=4 -> phase1=3 -> dist=11 -> 1890+27=1917
  const cycles = calculateSadeSatiLifecycle(4, 1890);
  assert.equal(cycles.length, 3);
  assert.equal(cycles[0].phases[0].approxStartYear, 1917);
  assert.deepEqual(cycles[0].phases.map((p) => p.signIndex), [3, 4, 5]);
});

test('analyzeManglikDosha keeps severity consistent with hasManglik and scopes lagna parihara', () => {
  const globalCancel: any = {
    mars: { rashi: 1 },
    moon: { rashi: 1 },
    venus: { rashi: 1 },
    jupiter: { rashi: 1 }, // Global Jupiter conjunction cancels all 3
  };
  const resGlobal = analyzeManglikDosha(globalCancel, 1);
  assert.equal(resGlobal.hasManglik, false);
  assert.equal(resGlobal.severity, 'None');

  const lagnaOnlyParihara: any = {
    mars: { rashi: 1 }, // Aries Lagna (hLagna=1, marsRashi=1 -> lagna parihara), but 1st from Moon (Manglik)
    moon: { rashi: 1 },
    venus: { rashi: 3 },
  };
  const resScoped = analyzeManglikDosha(lagnaOnlyParihara, 1);
  assert.equal(resScoped.hasManglik, true);
  assert.equal(resScoped.severity, 'Mild');
});

test('calculateSankranti finds Dhanu Sankranti (rashi 8) within the requested year', () => {
  const res = calculateSankranti({ year: 2026, rashiIndex: 8 });
  assert.ok(res.timestampUTC.startsWith('2026-12-'), `Expected Dec 2026, got ${res.timestampUTC}`);
});

test('calculateNumerology handles Infinity, scientific notation (1e21), and negative floats without NaN', () => {
  for (const day of [-15.4, Number.POSITIVE_INFINITY, 1e21]) {
    const res = calculateNumerology({ year: 1995, month: 6, day, name: 'Test' });
    assert.ok(Number.isFinite(res.radicalNumber));
    assert.ok(Number.isFinite(res.destinyNumber));
  }
});

test('findDateFromCriteria rejects > 100-year spans, invalid coords, and NaN margin', () => {
  const span = findDateFromCriteria({ targetRashis: { sun: 1 } }, 1900, 2100);
  assert.ok(span.error && /100 years/i.test(span.error));

  const badCoords = findDateFromCriteria({ targetRashis: { sun: 1 } }, 2000, 2001, 120, 77);
  assert.ok(badCoords.error && /coordinates/i.test(badCoords.error));

  const badMargin = findDateFromCriteria({ targetDegrees: { sun: 10 } }, 2000, 2001, 28, 77, Number.NaN);
  assert.ok(badMargin.error && /margin/i.test(badMargin.error));
});

test('calculateAdvancedMuhurtaService handles polar latitudes without throwing', () => {
  const res = calculateAdvancedMuhurtaService({ year: 2026, month: 6, day: 21, latitude: 85, longitude: 0, timezoneOffset: 0 });
  assert.equal(res.dayChoghadiya.length, 8);
  assert.equal(res.nightChoghadiya.length, 8);
});

console.log(`\n${passed} passed, 0 failed`);
