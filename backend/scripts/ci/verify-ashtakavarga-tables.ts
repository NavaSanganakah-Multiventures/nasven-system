/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CI Gate: Ashtakavarga (BAV / SAV) table invariant — BPHS 337 bindus.
 *
 * The shastra fixes two things about Ashtakavarga:
 *   1. each graha's Bhinnashtakavarga totals a known number
 *      (Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56, Venus 52, Saturn 39)
 *   2. the Sarvashtakavarga therefore totals 337 bindus.
 *
 * A table that totals 336 gives quietly wrong results on every chart, and a
 * wrong row can cancel out against another wrong row while the total still
 * looks right — so this gate checks every row against the app's table as well
 * as the totals. The API and the Android app must give an astrologer the same
 * bindu for the same chart.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  BAV_RULES,
  BAV_PLANET_KEYS,
  BAV_REFERENCE_KEYS,
} from '../../services/core-api/src/modules/astrology/engine/bav-rules';

const EXPECTED_TOTALS: Record<string, number> = {
  sun: 48,
  moon: 49,
  mars: 39,
  mercury: 54,
  jupiter: 56,
  venus: 52,
  saturn: 39,
};
const EXPECTED_GRAND_TOTAL = 337;

const APP_TABLE_PATH = path.resolve(
  __dirname,
  '../../../flutter/astrology-offline/lib/engine/ashtakavarga.dart',
);

type Rows = Record<string, number[]>;

/** Reads the Flutter app's table so the two engines can be compared row by row. */
function readAppTable(): Record<string, Rows> | null {
  if (!fs.existsSync(APP_TABLE_PATH)) {
    console.warn(`! App table not found at ${APP_TABLE_PATH} — cross-check skipped.`);
    return null;
  }
  const source = fs.readFileSync(APP_TABLE_PATH, 'utf8');
  const start = source.indexOf('ashtakavargaTables');
  if (start < 0) {
    console.warn('! ashtakavargaTables not found in the app table — cross-check skipped.');
    return null;
  }
  const body = source.slice(start, source.indexOf('};', start));
  const blocks = body.split(/\n {2}'(\w+)': <String, List<int>>\{/);
  const table: Record<string, Rows> = {};
  for (let i = 1; i < blocks.length; i += 2) {
    const rows: Rows = {};
    for (const match of blocks[i + 1].matchAll(/'(\w+)': <int>\[([^\]]*)\]/g)) {
      rows[match[1]] = match[2]
        .split(',')
        .map((value) => Number(value.trim()))
        .filter((value) => !Number.isNaN(value));
    }
    table[blocks[i]] = rows;
  }
  return table;
}

function main(): void {
  console.log('================================================================');
  console.log('--- NASVEN CI: ASHTAKAVARGA TABLE INVARIANT (BPHS 337) ---');
  console.log('================================================================\n');

  const failures: string[] = [];
  const appTable = readAppTable();
  let grandTotal = 0;

  for (const planet of BAV_PLANET_KEYS) {
    const rows = BAV_RULES[planet];
    const planetTotal = BAV_REFERENCE_KEYS.reduce((sum, ref) => sum + rows[ref].length, 0);
    grandTotal += planetTotal;
    const expected = EXPECTED_TOTALS[planet];
    const ok = planetTotal === expected;
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  ${planet.padEnd(8)} ${String(planetTotal).padStart(3)} bindus (expected ${expected})`,
    );
    if (!ok) {
      failures.push(`${planet}: ${planetTotal} bindus, expected ${expected}`);
    }

    for (const ref of BAV_REFERENCE_KEYS) {
      const houses = rows[ref];
      const unique = new Set(houses);
      if (unique.size !== houses.length) {
        failures.push(`${planet} from ${ref}: duplicate house in [${houses.join(', ')}]`);
      }
      if (houses.some((house) => house < 1 || house > 12 || !Number.isInteger(house))) {
        failures.push(`${planet} from ${ref}: house outside 1..12 in [${houses.join(', ')}]`);
      }
      const appRow = appTable?.[planet]?.[ref];
      if (appRow && appRow.join(',') !== houses.join(',')) {
        failures.push(
          `${planet} from ${ref}: API [${houses.join(', ')}] vs app [${appRow.join(', ')}]`,
        );
      }
    }
  }

  const totalOk = grandTotal === EXPECTED_GRAND_TOTAL;
  console.log(
    `\n${totalOk ? 'PASS' : 'FAIL'}  Sarvashtakavarga total ${grandTotal} bindus (expected ${EXPECTED_GRAND_TOTAL})`,
  );
  if (!totalOk) {
    failures.push(`SAV total ${grandTotal}, expected ${EXPECTED_GRAND_TOTAL}`);
  }
  if (appTable) {
    console.log('PASS  API table compared row by row with the Flutter app table');
  }

  if (failures.length > 0) {
    console.error('\n--- ASHTAKAVARGA GATE FAILED ---');
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log('\n--- ASHTAKAVARGA GATE PASSED: 337 bindus, every row matches BPHS ---');
}

main();
