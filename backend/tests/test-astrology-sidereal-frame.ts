/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Golden-value suite for the sidereal coordinate frame (the "double precession"
 * class of bug).
 *
 * `Astronomy.Ecliptic()` converts an EQJ (J2000) vector to the TRUE ECLIPTIC OF
 * DATE. Feeding it an equator-of-date vector (`Equator(..., ofdate = true)`)
 * silently precesses twice: ~0.38° in 2026, which moves nakshatra padas, D9 and
 * tithi/nakshatra end times. These tests pin the convention to independent
 * astronomy-engine entry points (`SunPosition`, `EclipticGeoMoon`) and a known
 * Lahiri absolute value, so a reintroduced frame mismatch fails loudly.
 */

import * as Astronomy from 'astronomy-engine';
import fs from 'node:fs';
import path from 'node:path';
import { getAyanamsaFromTime } from '../services/core-api/src/modules/astrology/engine/ayanamsa-logic';
import {
  funnelSearch,
  getEclipticOfDate,
  getTopocentricSiderealLongitude,
} from '../services/core-api/src/modules/astrology/engine/astro-engine-core';
import { getNirayanaLongitude } from '../services/core-api/src/modules/astrology/engine/reverse-scan';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

const norm = (d: number) => ((d % 360) + 360) % 360;
const arcmin = (deg: number) => deg * 60;
const observer = new Astronomy.Observer(28.6139, 77.209, 200);
const DATES = [
  new Date('1950-03-21T00:00:00Z'),
  new Date('1970-01-01T00:00:00Z'),
  new Date('2000-01-01T12:00:00Z'),
  new Date('2026-12-14T00:00:00Z'),
];

function checkSunFrame(date: Date) {
  const time = new Astronomy.AstroTime(date);
  const ayanamsa = getAyanamsaFromTime(time, 'LAHIRI');
  // Independent path: SunPosition() is documented as true ecliptic of date.
  const tropical = Astronomy.SunPosition(time).elon;
  const reference = norm(tropical - ayanamsa);

  const topocentric = getTopocentricSiderealLongitude(Astronomy.Body.Sun, date, observer);
  const nirayana = getNirayanaLongitude(Astronomy.Body.Sun, time, observer);
  const helper = norm(getEclipticOfDate(Astronomy.Body.Sun, time, observer, 'topocentric').elon - ayanamsa);

  const label = date.toISOString().slice(0, 10);
  for (const [name, value] of [
    ['getTopocentricSiderealLongitude', topocentric],
    ['getNirayanaLongitude', nirayana],
    ['getEclipticOfDate(topocentric)', helper],
  ] as const) {
    const diff = Math.abs(((value - reference + 540) % 360) - 180);
    assert(
      arcmin(diff) < 1.0,
      `${label}: ${name} matches of-date Sun within 1' (${arcmin(diff).toFixed(2)}')`
    );
  }
}

async function run() {
  console.log('\n===== RUNNING ASTROLOGY SIDEREAL FRAME GOLDEN SUITE =====\n');

  // --- 1. Sun against the independent of-date path, across decades ----------
  console.log('--- 1. Sun sidereal frame vs documented of-date reference ---');
  for (const date of DATES) checkSunFrame(date);

  // --- 2. Absolute Lahiri anchor (regression values) -----------------------
  console.log('\n--- 2. Fixed Lahiri longitude anchors ---');
  const anchors: Array<[string, number]> = [
    ['1970-01-01T00:00:00Z', 256.7221],
    ['2000-01-01T12:00:00Z', 256.5156],
    ['2026-12-14T00:00:00Z', 237.7639],
  ];
  for (const [iso, expected] of anchors) {
    const date = new Date(iso);
    const time = new Astronomy.AstroTime(date);
    const ayanamsa = getAyanamsaFromTime(time, 'LAHIRI');
    const actual = norm(Astronomy.SunPosition(time).elon - ayanamsa);
    const diff = Math.abs(((actual - expected + 540) % 360) - 180);
    assert(arcmin(diff) < 0.6, `Sun sidereal ${iso} = ${actual.toFixed(4)}° (expected ~${expected}°)`);
  }

  // --- 3. Moon against EclipticGeoMoon (geocentric, of-date) ---------------
  console.log('\n--- 3. Moon geocentric frame vs EclipticGeoMoon ---');
  for (const date of DATES) {
    const time = new Astronomy.AstroTime(date);
    const ayanamsa = getAyanamsaFromTime(time, 'LAHIRI');
    const reference = norm(Astronomy.EclipticGeoMoon(time).lon - ayanamsa);
    const actual = norm(getEclipticOfDate(Astronomy.Body.Moon, time, observer, 'geocentric').elon - ayanamsa);
    const diff = Math.abs(((actual - reference + 540) % 360) - 180);
    assert(arcmin(diff) < 0.6, `Moon ${date.toISOString().slice(0, 10)} matches EclipticGeoMoon (${arcmin(diff).toFixed(2)}')`);
  }

  // --- 4. Topocentric parallax is real, frame error is not -----------------
  console.log('\n--- 4. Topocentric vs geocentric: parallax, not precession ---');
  const t0 = new Astronomy.AstroTime(new Date('2026-12-14T00:00:00Z'));
  const moonGeo = getEclipticOfDate(Astronomy.Body.Moon, t0, observer, 'geocentric').elon;
  const moonTopo = getEclipticOfDate(Astronomy.Body.Moon, t0, observer, 'topocentric').elon;
  const parallax = Math.abs(((moonTopo - moonGeo + 540) % 360) - 180);
  assert(parallax > 0.05 && parallax < 1.5, `Lunar parallax within physical range: ${arcmin(parallax).toFixed(1)}'`);

  // The old (buggy) path fed an of-date vector to Ecliptic(); it must stay
  // measurably different, otherwise this suite has stopped guarding anything.
  const buggy = Astronomy.Ecliptic(Astronomy.Equator(Astronomy.Body.Moon, t0, observer, true, true).vec).elon;
  const buggyAyanamsa = getAyanamsaFromTime(t0, 'LAHIRI');
  const buggySidereal = norm(buggy - buggyAyanamsa);
  const buggyGeo = norm(moonGeo - buggyAyanamsa);
  const gap = Math.abs(((buggySidereal - buggyGeo + 540) % 360) - 180);
  assert(gap > 0.3, `of-date input is ~0.38° off (measured ${gap.toFixed(4)}°)`);

  // --- 5. Mesha Sankranti sanity (absolute, independent of formula) --------
  console.log('\n--- 5. Sidereal Sun crosses 0° on Mesha Sankranti (~14 Apr 2026) ---');
  const april13 = new Astronomy.AstroTime(new Date('2026-04-13T00:00:00Z'));
  const april15 = new Astronomy.AstroTime(new Date('2026-04-15T00:00:00Z'));
  const sunSidereal = (t: Astronomy.AstroTime) =>
    norm(getEclipticOfDate(Astronomy.Body.Sun, t, observer, 'geocentric').elon - getAyanamsaFromTime(t, 'LAHIRI'));
  assert(sunSidereal(april13) > 355, `13 Apr 2026 Sun is in Meena (${sunSidereal(april13).toFixed(2)}°)`);
  assert(sunSidereal(april15) < 5, `15 Apr 2026 Sun is in Mesha (${sunSidereal(april15).toFixed(2)}°)`);

  // --- 6. Static guard: no of-date vector may reach Ecliptic() -------------
  console.log('\n--- 6. Static guard against reintroducing of-date vectors ---');
  const root = path.resolve(__dirname, '../services/core-api/src/modules/astrology');

  /** `Equator(body, time, observer, ofdate, aberration)` — ofdate is arg #4. */
  const equatorIsOfDate = (src: string, equatorStart: number): boolean => {
    const open = src.indexOf('(', equatorStart);
    if (open < 0) return false;
    // Depth-aware scan to the matching ')': arguments may themselves be
    // calls with nested parentheses, which a naive indexOf(')') truncates.
    let depth = 0;
    let close = -1;
    for (let i = open; i < src.length; i++) {
      if (src[i] === '(') depth++;
      else if (src[i] === ')' && --depth === 0) { close = i; break; }
    }
    if (close < 0) return false;
    // Split on top-level commas only (nested-call commas stay inside arg #1..#3).
    const args: string[] = [];
    let argDepth = 0;
    let argStart = open + 1;
    for (let i = open + 1; i < close; i++) {
      if (src[i] === '(') argDepth++;
      else if (src[i] === ')') argDepth--;
      else if (src[i] === ',' && argDepth === 0) {
        args.push(src.slice(argStart, i).trim());
        argStart = i + 1;
      }
    }
    args.push(src.slice(argStart, close).trim());
    return args[3] === 'true';
  };

  const isOffending = (src: string): boolean => {
    const callRe = /(?:Astronomy\.)?Ecliptic\s*\(/g;
    let m: RegExpExecArray | null;
    while ((m = callRe.exec(src))) {
      const after = src.slice(m.index + m[0].length);
      // Inline: Ecliptic(Equator(...))
      if (/^(?:Astronomy\.)?Equator\s*\(/.test(after)) {
        if (equatorIsOfDate(src, m.index + m[0].length)) return true;
        continue;
      }
      // Two-step: const eq = Equator(...); ... Ecliptic(eq.vec)
      const vecRef = after.match(/^\s*(\w+)\.vec\s*\)/);
      if (!vecRef) continue;
      const defRe = new RegExp(
        `(?:const|let|var)\\s+${vecRef[1]}\\s*=\\s*(?:Astronomy\\.)?Equator\\s*\\(`,
        'g'
      );
      const before = src.slice(0, m.index);
      let def: RegExpExecArray | null;
      while ((def = defRe.exec(before))) {
        if (equatorIsOfDate(src, def.index + def[0].length - 1)) return true;
      }
    }
    return false;
  };

  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') && isOffending(fs.readFileSync(full, 'utf8'))) {
        offenders.push(path.relative(root, full));
      }
    }
  };
  walk(root);
  assert(offenders.length === 0, `No of-date vector passed to Ecliptic() (${offenders.join(', ') || 'clean'})`);

  // --- 7. Transit funnel stays inside each bracket -------------------------
  console.log('\n--- 7. funnelSearch boundary precision ---');
  const funnelStart = new Date('2026-01-01T00:00:00.000Z');
  const crossedAtOrAfter = (threshold: Date) => (current: Date, previous: Date) =>
    current.getTime() >= threshold.getTime() && previous.getTime() < threshold.getTime();
  const funnelCases: Array<[string, string]> = [
    ['2026-01-01T00:00:59.000Z', 'last second of the first minute'],
    ['2026-01-01T00:59:59.000Z', 'last second of the first hour'],
    ['2026-01-01T01:00:00.000Z', 'exact hour boundary'],
    ['2026-01-01T23:59:59.000Z', 'last second of the first day'],
    ['2026-01-02T00:00:00.000Z', 'exact day boundary'],
  ];
  for (const [iso, label] of funnelCases) {
    const found = funnelSearch(funnelStart, crossedAtOrAfter(new Date(iso)));
    assert(found?.toISOString() === iso, `funnelSearch resolves ${label} (${found?.toISOString() ?? 'null'})`);
  }
  // With maxDaysToSearch=1 the search must not silently use a 366th/367th day:
  // the crossing is in the second day interval, so it is outside the limit.
  const outsideLimit = funnelSearch(
    funnelStart,
    crossedAtOrAfter(new Date('2026-01-02T12:00:00.000Z')),
    1
  );
  assert(outsideLimit === null, 'funnelSearch honours maxDaysToSearch exactly');

  console.log(`\n===== RESULTS: ${passed} passed, ${failed} failed =====`);
  if (failed > 0) process.exit(1);
  else process.exit(0);
}

run().catch((err) => {
  console.error('[FATAL ERROR IN TEST SUITE]:', err);
  process.exit(1);
});
