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

test('calculateSadeSatiLifecycle handles pre-1900 birth years without negative rashis', () => {
  const cycles = calculateSadeSatiLifecycle(4, 1890);
  assert.equal(cycles.length, 3);
  for (const c of cycles) {
    for (const p of c.phases) {
      assert.ok(p.approxStartYear >= 1890, `Expected approxStartYear >= 1890, got ${p.approxStartYear}`);
      assert.ok(p.signIndex >= 1 && p.signIndex <= 12, `Expected signIndex 1..12, got ${p.signIndex}`);
    }
  }
});

test('analyzeManglikDosha never sets Mild severity when Mars is not in 1,4,7,8,12', () => {
  const planets: any = {
    mars: { bhav: 3, rashi: 1 },
    moon: { rashi: 3 },
    venus: { rashi: 3 },
    jupiter: { rashi: 1 },
  };
  const res = analyzeManglikDosha(planets, 11);
  assert.equal(res.hasManglik, false);
  assert.equal(res.severity, 'None');
});

test('calculateSankranti finds Dhanu Sankranti (rashi 8) within the requested year', () => {
  const res = calculateSankranti({ year: 2026, rashiIndex: 8 });
  assert.ok(res.timestampUTC.startsWith('2026-12-'), `Expected Dec 2026, got ${res.timestampUTC}`);
});

test('calculateNumerology handles non-integer/negative day without NaN', () => {
  const res = calculateNumerology({ year: 1995, month: 6, day: -15.4, name: 'Test' });
  assert.ok(Number.isFinite(res.radicalNumber));
  assert.ok(Number.isFinite(res.destinyNumber));
});

test('findDateFromCriteria rejects > 200-year spans to prevent CPU DoS', () => {
  const res = findDateFromCriteria({ targetRashis: { sun: 1 } }, 1900, 2500);
  assert.ok(res.error && /200 years/i.test(res.error));
});

console.log(`\n${passed} passed, 0 failed`);
