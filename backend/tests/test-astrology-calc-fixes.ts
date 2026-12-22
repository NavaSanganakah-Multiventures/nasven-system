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
import { calculateShadbala } from '../services/core-api/src/modules/astrology/shadbala.service';
import { calcOjhaYugmaBala, calcKalaBala } from '../services/core-api/src/modules/astrology/engine/shadbala-math';
import { calculateChoghadiya } from '../services/core-api/src/modules/astrology/engine/muhurat-advanced-logic';
import { getYoni, getGrahaMaitri } from '../services/core-api/src/modules/astrology/engine/koota-scores';
import { calculateDeepSynastry } from '../services/core-api/src/modules/astrology/synastry.service';
import { calculateVarsheshwara, detectTajikaYogas } from '../services/core-api/src/modules/astrology/engine/varshphal-logic';
import { calculateVarshphalService, calculatePrashnaService } from '../services/core-api/src/modules/astrology/varshphal.service';
import { calculatePanchang } from '../services/core-api/src/modules/astrology/panchang.service';
import { calculateVarga } from '../services/core-api/src/modules/astrology/engine/varga-logic';
import { analyzeGeneralDoshas } from '../services/core-api/src/modules/astrology/engine/doshas-logic';
import { calculateLalKitab } from '../services/core-api/src/modules/astrology/lalkitab.service';
import { getPlanetaryPositions } from '../services/core-api/src/modules/astrology/engine/astro-logic';
import { localToUTC } from '../services/core-api/src/modules/astrology/engine/astro-engine-core';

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

test('Shadbala Ojha-Yugma grants odd-sign strength to Saturn and keeps Navamsha [0,9,6,3]', () => {
  // Odd Rashi (Aries=1) + Odd Navamsha (Aries=1) => 30 virupas for Saturn
  assert.equal(calcOjhaYugmaBala('Saturn', 1, 1), 30);
  // Even Rashi (Taurus=2) + Even Navamsha (Capricorn=10) => 0 for Saturn, 30 for Venus/Moon
  assert.equal(calcOjhaYugmaBala('Saturn', 2, 10), 0);
  assert.equal(calcOjhaYugmaBala('Venus', 2, 10), 30);
  assert.equal(calcOjhaYugmaBala('Moon', 2, 10), 30);

  // Taurus 0°..3°20' -> Capricorn (10), Cancer 0°..3°20' -> Cancer (4)
  assert.equal(calculateVarga(31, 9).rashiNum, 10);
  assert.equal(calculateVarga(91, 9).rashiNum, 4);

  // Shadbala service computes non-zero finite results consistently
  const sb = calculateShadbala({ year: 1990, month: 1, day: 1, hour: 10, minute: 30, timezoneOffset: 5.5, latitude: 28.6139, longitude: 77.209 });
  assert.ok(sb.saturn.total_virupas > 0 && Number.isFinite(sb.saturn.total_virupas));
});

test('Moon Paksha Bala approaches 0 near Amavasya and 60 near Purnima in both pakshas', () => {
  const newMoonShukla = calcKalaBala('Moon', 12, 0, 1, 0).paksha;
  const newMoonKrishna = calcKalaBala('Moon', 12, 0, 359, 0).paksha;
  const fullMoonBefore = calcKalaBala('Moon', 12, 0, 179, 0).paksha;
  const fullMoonAfter = calcKalaBala('Moon', 12, 0, 181, 0).paksha;
  assert.ok(newMoonShukla < 1, `Expected <1 near 1°, got ${newMoonShukla}`);
  assert.ok(newMoonKrishna < 1, `Expected <1 near 359°, got ${newMoonKrishna}`);
  assert.ok(fullMoonBefore > 59, `Expected >59 near 179°, got ${fullMoonBefore}`);
  assert.ok(fullMoonAfter > 59, `Expected >59 near 181°, got ${fullMoonAfter}`);
});

test('Night Choghadiya starts correctly for all 7 weekdays (+5 shift)', () => {
  const expectedFirst = ['Shubh', 'Char', 'Kaal', 'Udveg', 'Amrit', 'Rog', 'Labh'];
  const base = Date.UTC(2026, 0, 4, 0, 30, 0);
  for (let wd = 0; wd < 7; wd++) {
    const { nightChoghadiya } = calculateChoghadiya(base, base + 12 * 3600000, base + 24 * 3600000, wd);
    assert.equal(nightChoghadiya[0].type, expectedFirst[wd], `Weekday ${wd} mismatch`);
  }
});

test('Ashtakoot Revati Yoni is Elephant (4 w/ Bharani, 0 w/ Dhanishta) and Jup-Merc Maitri is 0.5', () => {
  assert.equal(getYoni(1, 26).score, 4); // Bharani + Revati (both Elephant)
  assert.equal(getYoni(22, 26).score, 0); // Dhanishta (Lion) vs Revati (Elephant)
  assert.equal(getYoni(3, 26).score, 2); // Rohini (Serpent) vs Revati (Elephant) — no false enemy
  assert.equal(getGrahaMaitri(2, 8).score, 0.5); // Gemini (Mercury) vs Sagittarius (Jupiter)
  assert.equal(getGrahaMaitri(8, 2).score, 0.5);
});

test('Synastry uses real Ashtakoot scoring rather than hardcoded yoni=4/gana=6 placeholders', () => {
  const res = calculateDeepSynastry(
    { dateIST: '15/08/1990, 10:30:00 AM', lat: 28.6139, lon: 77.209 },
    { dateIST: '20/11/1992, 04:15:00 PM', lat: 28.6139, lon: 77.209 }
  );
  const sum =
    res.ashtakootDetails.varna +
    res.ashtakootDetails.vashya +
    res.ashtakootDetails.tara +
    res.ashtakootDetails.yoni +
    res.ashtakootDetails.maitri +
    res.ashtakootDetails.gana +
    res.ashtakootDetails.bhakoot +
    res.ashtakootDetails.nadi;
  assert.equal(res.ashtakootScore, sum);
  assert.ok(sum >= 0 && sum <= 36);
});

test('Varshphal uses elemental Day/Night Tri-Rashi Lord and handles 0/360 wrap + retrograde Tajika yogas', () => {
  assert.equal(calculateVarsheshwara(1, 1, 1, true).candidates.trirashiLord, 'Sun');
  assert.equal(calculateVarsheshwara(1, 1, 1, false).candidates.trirashiLord, 'Jupiter');
  assert.equal(calculateVarsheshwara(2, 2, 2, true).candidates.trirashiLord, 'Venus');
  assert.equal(calculateVarsheshwara(2, 2, 2, false).candidates.trirashiLord, 'Moon');
  const wrapped = detectTajikaYogas(
    { name: 'Moon', speed: 13.0, nirayana: 358 },
    { name: 'Jupiter', speed: 0.1, nirayana: 2 }
  );
  assert.equal(wrapped[0]?.type, 'Ithasala');
  const retro = detectTajikaYogas(
    { name: 'Mercury', speed: -1.0, nirayana: 18 },
    { name: 'Jupiter', speed: 0.1, nirayana: 15 }
  );
  assert.equal(retro[0]?.type, 'Ithasala');
  const vp = calculateVarshphalService({ birthYear: 1990, birthMonth: 1, birthDay: 1, targetYear: 2026, latitude: 28.6139, longitude: 77.209, timezoneOffset: 5.5 });
  assert.ok(vp.muntha.munthaRashi >= 1 && vp.muntha.munthaRashi <= 12);
});

test('Prashna default timestamp matches current UTC instant instead of shifting 5.5h back', () => {
  const before = Date.now();
  const pr = calculatePrashnaService({ questionCategory: 'career' });
  const after = Date.now();
  const ts = new Date(String(pr.prashnaTimeUTC)).getTime();
  assert.ok(ts >= before - 60_000 && ts <= after + 60_000, `Unexpected Prashna time drift: ${pr.prashnaTimeUTC}`);
});

test('Muhurat/Panchang respect local calendar weekday (+9 TZ) and pre-sunrise Vedic Vaar', () => {
  // 2026-12-21 is Monday; in Tokyo (+9), 06:00 JST = 2026-12-20 21:00 UTC (Sunday UTC!)
  const tokyo = calculateAdvancedMuhurtaService({ year: 2026, month: 12, day: 21, timezoneOffset: 9, latitude: 35.6762, longitude: 139.6503 });
  assert.equal(tokyo.date, '2026-12-21');
  assert.equal(tokyo.dayChoghadiya[0].type, 'Amrit'); // Monday starts with Amrit, not Sunday Udveg
  // Tuesday 2026-12-22 03:00 IST (before sunrise) -> Vedic Vaar is Monday (index 1)
  const preSunrise = calculatePanchang({ year: 2026, month: 12, day: 22, hour: 3, minute: 0, timezoneOffset: 5.5, latitude: 28.6139, longitude: 77.209 });
  assert.equal(preSunrise.vaar.index, 1);
});

test('Varga boundaries use <, Kemdruma checks Moon kendras, and LalKitab guards malformed dateIST', () => {
  assert.equal(calculateVarga(15, 2).rashiNum, 4); // Aries 15° -> Moon Hora (Cancer=4)
  assert.equal(calculateVarga(5, 30).rashiNum, 11); // Aries 5° -> Aquarius (11)
  const kem = analyzeGeneralDoshas({ moon: { rashi: 1, nirayana: 5, name: 'चंद्र' }, mercury: { rashi: 4, nirayana: 95, name: 'बुध' } } as any, 3);
  assert.equal(kem.kemdruma.isCancelled, true);
  assert.throws(() => calculateLalKitab({ dateIST: 'bad-date' }), /Invalid dateIST/);
  const noSeconds = calculateLalKitab({ dateIST: '15/08/1990, 10:30 AM' });
  assert.ok(noSeconds.planets.sun && noSeconds.lagna.house === 1);
  const bPos = getPlanetaryPositions(localToUTC(2026, 1, 1, 12, 0, 5.5), 28.6139, 77.209);
  assert.ok(bPos.sun.nirayana >= 0 && bPos.sun.nirayana < 360);
});

console.log(`\n${passed} passed, 0 failed`);
