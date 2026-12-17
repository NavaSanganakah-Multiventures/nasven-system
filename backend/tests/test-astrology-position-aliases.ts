/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit: capitalised planet aliases in getPlanetaryPositions.
 *
 * The lowercase keys (sun, jupiter, ...) are the rich entries, but shadbala
 * reads the capitalised aliases (positions['Sun'].nirayana,
 * positions['Jupiter'].rashi). Those were hard-coded to rashi 0 / nirayana 0,
 * silently skewing the bala calculation.
 *
 * Run: npx tsx backend/tests/test-astrology-position-aliases.ts
 */

import { getPlanetaryPositions } from '../services/core-api/src/modules/astrology/engine/astro-logic';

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

const positions = getPlanetaryPositions(new Date('1990-01-01T05:00:00.000Z'), 28.6139, 77.209);

for (const planet of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const) {
  const alias = positions[planet];
  const rich = positions[planet.toLowerCase()];
  check(
    alias.nirayana === rich.nirayana && alias.rashi === rich.rashi,
    `${planet} alias carries the same rashi/nirayana as ${planet.toLowerCase()}`
  );
}

check(positions['Rahu'].nirayana === positions['rahu'].nirayana, 'Rahu alias matches rahu');
check(positions['Ketu'].nirayana === positions['ketu'].nirayana, 'Ketu alias matches ketu');
check(positions['Ascendant'].nirayana === positions['lagna'].nirayana, 'Ascendant alias matches lagna');

console.log(`\n===== POSITION ALIASES: ${passed} passed, ${failed} failed =====\n`);
if (failed > 0) process.exit(1);
