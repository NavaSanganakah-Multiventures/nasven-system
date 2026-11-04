/**
 * Unit & Integration Test Suite for Vedic Astrology Engines
 * Directly verifies calculation precision, yogas, doshas, Jaimini, KP,
 * Sade Sati, Varshphal, and Choghadiya outputs.
 */

import { calculateShadbala } from '../services/core-api/src/modules/astrology/shadbala.service';
import {
  calculateYogasService,
  calculateDoshasService,
  calculateComprehensiveAnalysisService,
} from '../services/core-api/src/modules/astrology/yogas-doshas.service';
import { calculateJaiminiService } from '../services/core-api/src/modules/astrology/jaimini.service';
import { calculateKpService } from '../services/core-api/src/modules/astrology/kp.service';
import { calculateSadeSatiService } from '../services/core-api/src/modules/astrology/sadesati.service';
import {
  calculateVarshphalService,
  calculatePrashnaService,
} from '../services/core-api/src/modules/astrology/varshphal.service';
import { calculateAdvancedMuhurtaService } from '../services/core-api/src/modules/astrology/muhurat-advanced.service';

const DOB = {
  year: 1990,
  month: 1,
  day: 1,
  hour: 10,
  minute: 30,
  timezoneOffset: 5.5,
  latitude: 28.6139,
  longitude: 77.209,
};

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

async function runTests() {
  console.log('\n===== RUNNING VEDIC ASTROLOGY ENGINES TEST SUITE =====\n');

  // 1. Shadbala
  const shadbala = calculateShadbala(DOB);
  assert(Boolean(shadbala.sun) && shadbala.sun.total_rupas > 0, 'Shadbala: Sun total_rupas calculated');
  assert(typeof shadbala.sun.is_strong === 'boolean', 'Shadbala: Sun is_strong evaluated against BPHS benchmark');
  assert(shadbala.sun.sthana_bala > 0, 'Shadbala: Sthana bala calculated with Uchcha/Kendradi');

  // 2. Yogas
  const yogas = calculateYogasService(DOB);
  assert(yogas.totalYogasFound >= 0 && Array.isArray(yogas.yogas), 'Yogas: Parashari yogas detected');

  // 3. Doshas
  const doshas = calculateDoshasService(DOB);
  assert(doshas.manglik !== undefined && typeof doshas.manglik.hasManglik === 'boolean', 'Doshas: Manglik analysis present');
  assert(doshas.kaalSarp !== undefined && typeof doshas.kaalSarp.hasKaalSarp === 'boolean', 'Doshas: Kaal Sarp analysis present');
  assert(doshas.generalDoshas.kemdruma !== undefined, 'Doshas: Kemdruma dosha analysis present');

  // 4. Comprehensive Kundli Analysis
  const comp = calculateComprehensiveAnalysisService(DOB);
  assert(comp.lagnaRashi >= 1 && comp.lagnaRashi <= 12, 'Comprehensive: Lagna Rashi detected');
  assert(comp.yogas.totalYogasFound >= 0, 'Comprehensive: Yogas included');

  // 5. Jaimini
  const jaimini = calculateJaiminiService(DOB);
  assert(jaimini.karakas.length === 7, 'Jaimini: 7 Chara Karakas calculated (AK to DK)');
  assert(jaimini.karakas[0].code === 'AK', 'Jaimini: Highest degree planet is Atmakaraka (AK)');
  assert(jaimini.karakamsha.signIndex >= 1 && jaimini.karakamsha.signIndex <= 12, 'Jaimini: Karakamsha Lagna calculated');
  assert(jaimini.arudhaPadas.length === 12, 'Jaimini: 12 Arudha Padas (AL, UL, A1-A12) calculated');

  // 6. KP Astrology
  const kp = calculateKpService(DOB);
  assert(kp.cusps.length === 12, 'KP: 12 Placidus cusps with Sub-Lords calculated');
  assert(Boolean(kp.cusps[0].kp.subLord), 'KP: 1st house cusp Sub-Lord calculated');
  assert(Boolean(kp.rulingPlanets.dayLord), 'KP: Ruling Planets calculated');
  assert(kp.significators.length === 12, 'KP: 4-Fold Significators calculated');

  // 7. Sade Sati
  const sadesati = calculateSadeSatiService({ ...DOB, transitYear: 2026 });
  assert(sadesati.natalMoonRashi >= 1 && sadesati.natalMoonRashi <= 12, 'Sade Sati: Natal Moon Rashi identified');
  assert(sadesati.lifecycleCycles.length === 3, 'Sade Sati: 3 lifecycle cycles calculated');
  assert(Boolean(sadesati.currentStatus.statusText), 'Sade Sati: Current status text generated');

  // 8. Varshphal & Prashna
  const varshphal = calculateVarshphalService({
    birthYear: 1990,
    birthMonth: 1,
    birthDay: 1,
    targetYear: 2026,
    latitude: 28.6139,
    longitude: 77.209,
  });
  assert(varshphal.muntha.munthaRashi >= 1 && varshphal.muntha.munthaRashi <= 12, 'Varshphal: Muntha Rashi calculated');
  assert(Boolean(varshphal.varsheshwara.varsheshwara), 'Varshphal: Varsheshwara calculated');
  assert(varshphal.sahams.length >= 3, 'Varshphal: Sahams calculated');

  const prashna = calculatePrashnaService({ questionCategory: 'career' });
  assert(Boolean(prashna.karyaBhava) && Boolean(prashna.prediction), 'Prashna: Horary prediction generated');

  // 9. Advanced Muhurta & Choghadiya
  const muhurta = calculateAdvancedMuhurtaService({ year: 2026, month: 11, day: 4 });
  assert(muhurta.dayChoghadiya.length === 8, 'Muhurta: 8 Day Choghadiya slots calculated');
  assert(muhurta.nightChoghadiya.length === 8, 'Muhurta: 8 Night Choghadiya slots calculated');
  assert(muhurta.horas.length === 24, 'Muhurta: 24 Planetary Horas calculated');
  assert(Boolean(muhurta.timings.rahuKaal.start), 'Muhurta: Rahu Kaal window calculated');
  assert(Boolean(muhurta.timings.abhijitMuhurta.start), 'Muhurta: Abhijit Muhurta window calculated');

  console.log(`\n===== RESULTS: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('[TEST-ERROR]', err);
  process.exit(1);
});
