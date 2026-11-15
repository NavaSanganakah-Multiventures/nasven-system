/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Gati (velocity) engine verification.
 *
 * No database, no HTTP. Run with: npx tsx backend/tests/test-astrology-velocity.ts
 *
 * These are accuracy checks, not presence checks: every bound below comes from
 * astronomy (mean daily motion, Mercury/Venus elongation limits, the Moon's
 * 5.15° latitude limit, the Sun's declination rate at equinox and solstice).
 */

import { AstroTime, Observer } from 'astronomy-engine';
import {
  calculateAllMotions,
  calculateBodyMotion,
  calculateNodeMotion,
  MOTION_BODIES,
  VELOCITY_BASIS,
  VELOCITY_STEP_DAYS,
  normalizeDelta,
} from '../services/core-api/src/modules/astrology/engine/velocity';
import { PLANET_MEAN_SPEED_DEG_PER_DAY } from '../services/core-api/src/modules/astrology/engine/constants';
import { calculateAstro } from '../services/core-api/src/modules/astrology/astro.service';
import { calculateGochar } from '../services/core-api/src/modules/astrology/gochar.service';
import { calculateEphemeris } from '../services/core-api/src/modules/astrology/ephemeris.service';

const OBS = new Observer(23.9833, 77.0167, 0);
const SUN = MOTION_BODIES.find((b) => b.id === 'sun')!;
const MOON = MOTION_BODIES.find((b) => b.id === 'moon')!;
const MERCURY = MOTION_BODIES.find((b) => b.id === 'mercury')!;
const VENUS = MOTION_BODIES.find((b) => b.id === 'venus')!;

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string): void {
  if (condition) {
    passed++;
    console.log(`[PASS] ${name}`);
  } else {
    failed++;
    console.error(`[FAIL] ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function at(iso: string): AstroTime {
  return new AstroTime(new Date(iso));
}

function main(): void {
  console.log('\n===== GATI ENGINE VERIFICATION =====\n');

  const t = at('2026-11-15T06:30:00Z');

  // 1. Sun moves at the mean rate, always direct.
  const sun = calculateBodyMotion(SUN.body, 'sun', t, OBS);
  // The Sun's apparent rate runs 0.953–1.019 deg/day (orbital eccentricity).
  assert(sun.bhukti > 0.94 && sun.bhukti < 1.03, 'Sun bhukti inside 0.94–1.03', String(sun.bhukti));
  assert(Math.abs(sun.gati_rate - sun.bhukti) < 0.03, 'Sun instantaneous rate matches 24h bhukti', `${sun.gati_rate} vs ${sun.bhukti}`);
  assert(sun.gati === 'मार्गी', 'Sun is always मार्गी', sun.gati);

  // 2. Moon: mean 13.176, perigee/apogee spread is roughly ±12%.
  const moon = calculateBodyMotion(MOON.body, 'moon', t, OBS);
  assert(moon.bhukti > 11.5 && moon.bhukti < 15.0, 'Moon bhukti inside 11.5–15.0', String(moon.bhukti));
  assert(moon.gati === 'मार्गी', 'Moon is always मार्गी', moon.gati);
  assert(Math.abs(moon.vikshepa_gati) < 1.5, 'Moon vikshepa-gati below 1.5 deg/day', String(moon.vikshepa_gati));

  // 3. Inferior planets can never exceed their elongation-limited speed.
  const mercury = calculateBodyMotion(MERCURY.body, 'mercury', t, OBS);
  const venus = calculateBodyMotion(VENUS.body, 'venus', t, OBS);
  assert(Math.abs(mercury.bhukti) < 2.3, 'Mercury bhukti inside ±2.3', String(mercury.bhukti));
  assert(Math.abs(venus.bhukti) < 1.3, 'Venus bhukti inside ±1.3', String(venus.bhukti));

  // 4. Vertical axis is independent of the horizontal one.
  const sunDec = Math.abs(sun.kranti_gati);
  const sunLat = Math.abs(sun.vikshepa_gati);
  assert(sunDec > sunLat, 'Sun kranti-gati exceeds vikshepa-gati (ecliptic vs equator)', `${sunDec} vs ${sunLat}`);

  // 5. Declination rate must peak at the equinox and vanish at the solstice.
  const equinox = calculateBodyMotion(SUN.body, 'sun', at('2026-03-20T12:00:00Z'), OBS);
  const solstice = calculateBodyMotion(SUN.body, 'sun', at('2026-06-21T12:00:00Z'), OBS);
  assert(Math.abs(equinox.kranti_gati) > 0.3, 'Sun kranti-gati above 0.3 at equinox', String(equinox.kranti_gati));
  assert(Math.abs(solstice.kranti_gati) < 0.12, 'Sun kranti-gati below 0.12 at solstice', String(solstice.kranti_gati));
  assert(equinox.kranti_disha === 'उत्तर', 'Sun moves उत्तर in kranti at March equinox', equinox.kranti_disha);

  // 6. Retrograde flag and direction must agree for every non-luminary.
  const all = calculateAllMotions(t, OBS);
  let consistent = true;
  for (const b of MOTION_BODIES) {
    const m = all[b.id];
    const isLuminary = b.id === 'sun' || b.id === 'moon';
    if (!isLuminary && (m.gati === 'वक्री') !== m.gati_rate < 0) consistent = false;
    if (!isLuminary && m.station && Math.abs(m.gati_rate) > PLANET_MEAN_SPEED_DEG_PER_DAY[b.id] * 0.025) {
      consistent = false;
    }
    if (Math.sign(m.bhukti) !== Math.sign(m.gati_rate)) consistent = false;
  }
  assert(consistent, 'gati / gati_rate sign / bhukti sign / station threshold all agree');

  // 7. Central difference converges: halving the step must barely move the number.
  const coarse = calculateBodyMotion(MERCURY.body, 'mercury', t, OBS, VELOCITY_STEP_DAYS);
  const fine = calculateBodyMotion(MERCURY.body, 'mercury', t, OBS, VELOCITY_STEP_DAYS / 2);
  assert(
    Math.abs(coarse.gati_rate - fine.gati_rate) < 0.006,
    'Instantaneous rate stable under step halving (< 0.006 deg/day)',
    `${coarse.gati_rate} vs ${fine.gati_rate}`
  );

  // 8. A full year must contain Mercury retrograde days — station logic is live.
  let retroDays = 0;
  let stationDays = 0;
  for (let d = 0; d < 365; d++) {
    const day = new AstroTime(new Date(Date.UTC(2026, 0, 1) + d * 86400000));
    const m = calculateBodyMotion(MERCURY.body, 'mercury', day, OBS);
    if (m.gati === 'वक्री') retroDays++;
    if (m.station) stationDays++;
  }
  console.log(`  [info] Mercury 2026: retrograde ${retroDays} days, station ${stationDays} days`);
  assert(retroDays >= 40 && retroDays <= 120, 'Mercury retrograde days in 2026 between 40 and 120', String(retroDays));
  // Three retrograde loops a year give six stations; a 2% window spans a few days each.
  assert(stationDays >= 3 && stationDays <= 15, 'Mercury station days in 2026 between 3 and 15', String(stationDays));

  // 9. Angle helper and basis metadata.
  assert(normalizeDelta(359) === -1 && normalizeDelta(1) === 1, 'normalizeDelta wraps into (-180, 180]');
  assert(VELOCITY_BASIS.method === 'central-difference', 'Basis declares central difference');
  assert(VELOCITY_BASIS.step_days === VELOCITY_STEP_DAYS, 'Basis step matches constant');
  const missing = MOTION_BODIES.filter((b) => !PLANET_MEAN_SPEED_DEG_PER_DAY[b.id]);
  assert(missing.length === 0, 'Every body has a mean speed baseline', missing.map((m) => m.id).join(','));

  // 10. Mean node: always retrograde, sits on the ecliptic.
  const node = calculateNodeMotion(t);
  assert(node.gati === 'वक्री' && node.gati_rate < 0, 'Mean node is always वक्री', String(node.gati_rate));
  assert(Math.abs(node.gati_rate + 0.0529) < 0.005, 'Mean node retreats about 0.0529 deg/day', String(node.gati_rate));
  assert(node.vikshepa_gati === 0 && node.kranti_gati === 0, 'Mean node stays on the ecliptic');

  // 11. Wiring: the same block must reach every endpoint that exposes motion.
  const astro = calculateAstro({
    year: 2026, month: 11, day: 15, hour: 12, timezoneOffset: 5.5, latitude: 23.9833, longitude: 77.0167,
  });
  assert(Boolean(astro.planets.sun.motion), 'astro: सूर्य carries motion');
  assert(astro.planets.rahu.motion?.gati === 'वक्री', 'astro: राहु carries node motion');
  assert(astro.planets.lagna.motion === undefined, 'astro: लग्न has no motion block');

  const eph = calculateEphemeris({
    year: 2026, month: 11, day: 15, hour: 12, timezoneOffset: 5.5, latitude: 23.9833, longitude: 77.0167,
  });
  assert(Math.abs(eph.sun.dailySpeedDegrees - eph.sun.motion.bhukti) < 1e-9, 'ephemeris: dailySpeedDegrees equals भुक्ति');
  assert(eph.sun.isRetrograde === (eph.sun.motion.gati === 'वक्री'), 'ephemeris: isRetrograde follows gati');

  const gc = calculateGochar({
    year: 2026, month: 10, day: 16, hour: 15, minute: 17, timezoneOffset: 5.5,
    latitude: 23.9833, longitude: 77.0167, targetDate: '2026-11-15T06:30:00.000Z',
  });
  assert(Boolean(gc.gochar.saturn.motion), 'gochar: शनि carries motion');
  assert(gc.gochar.rahu.motion?.gati === 'वक्री', 'gochar: राहु carries node motion');
  assert(gc.gochar.saturn.motion?.kranti_gati !== undefined, 'gochar: क्रांति-गति present');

  console.log(`\n===== ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

main();
