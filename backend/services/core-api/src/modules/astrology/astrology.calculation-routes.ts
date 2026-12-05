/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Calculation Route Table
 *
 * The same calculation controllers are mounted twice:
 *   - /api/v1/astrology/*         guarded by astrologyAuthMiddleware (Bearer/API key)
 *   - /api/v1/public/astrology/*  guarded by astrologyPublicMiddleware (50/day/IP)
 *
 * Keeping the table in one place stops the two namespaces from drifting apart.
 * Rule 12 compliant: Sub-250 lines.
 */

import type { Hono, MiddlewareHandler } from 'hono';
import { AstroController } from './astro.controller';
import { DashaController } from './dasha.controller';
import {
  GocharController,
  TransitController,
  VargaController,
  EphemerisController,
} from './gochar-transit.controller';
import {
  PanchangController,
  AshtakvargaController,
  ShadbalaController,
  BhavachalitController,
} from './panchang-ashtakvarga.controller';
import {
  SankrantiController,
  LalKitabController,
  MandochchController,
  NumerologyController,
} from './sankranti-numerology.controller';
import { ReverseController, ChartController } from './reverse-chart.controller';
import {
  MatchmakingController,
  MuhuratController,
  WeatherController,
  BnnController,
} from './matchmaking-weather.controller';
import { YogasDoshasController } from './yogas-doshas.controller';
import { JaiminiKpController } from './jaimini-kp.controller';
import { SadesatiVarshphalController } from './sadesati-varshphal.controller';
import { MuhurtaAdvancedController } from './muhurat-advanced.controller';
import { AstrologyReportsController } from './astrology.reports.controller';

export function registerCalculationRoutes(router: Hono, guard: MiddlewareHandler): void {
  // Core chart & dasha
  router.post('/astro', guard, AstroController.positions);
  router.post('/dasha', guard, DashaController.vimshottari);
  router.post('/dasha/ashtottari', guard, DashaController.ashtottari);
  router.post('/dasha/yogini', guard, DashaController.yogini);

  // Transit, divisional charts & ephemeris
  router.post('/gochar', guard, GocharController.calculate);
  router.post('/transit/rashi', guard, TransitController.rashi);
  router.post('/transit/nakshatra', guard, TransitController.nakshatra);
  router.post('/varga', guard, VargaController.calculate);
  router.post('/panchang', guard, PanchangController.calculate);
  router.post('/ephemeris', guard, EphemerisController.calculate);

  // Strength, bhava & sankranti
  router.post('/ashtakvarga', guard, AshtakvargaController.calculate);
  router.post('/shadbala', guard, ShadbalaController.calculate);
  router.post('/bhavachalit', guard, BhavachalitController.calculate);
  router.post('/sankranti', guard, SankrantiController.calculate);
  router.post('/lalkitab', guard, LalKitabController.calculate);
  router.post('/mandochch', guard, MandochchController.calculate);
  router.post('/numerology', guard, NumerologyController.calculate);
  router.post('/reverse', guard, ReverseController.calculate);
  router.post('/chart/svg', guard, ChartController.svg);

  // Matchmaking, muhurat & weather
  router.post('/matchmaking/ashtakoot', guard, MatchmakingController.ashtakoot);
  router.post('/matchmaking/synastry', guard, MatchmakingController.synastry);
  router.post('/muhurat/vivah', guard, MuhuratController.vivah);
  router.post('/weather/rain', guard, WeatherController.rain);
  router.post('/weather/saptnadi', guard, WeatherController.saptnadi);
  router.post('/bnn/yogas', guard, BnnController.yogas);
  router.post('/bnn/timing', guard, BnnController.timing);
  router.post('/bnn/career-marriage', guard, BnnController.careerMarriage);

  // Enhanced Vedic astrology
  router.post('/yogas', guard, YogasDoshasController.yogas);
  router.post('/doshas', guard, YogasDoshasController.doshas);
  router.post('/kundli/comprehensive', guard, YogasDoshasController.comprehensive);
  router.post('/jaimini', guard, JaiminiKpController.jaimini);
  router.post('/kp', guard, JaiminiKpController.kp);
  router.post('/sadesati', guard, SadesatiVarshphalController.sadesati);
  router.post('/varshphal', guard, SadesatiVarshphalController.varshphal);
  router.post('/prashna', guard, SadesatiVarshphalController.prashna);
  router.post('/muhurat/advanced', guard, MuhurtaAdvancedController.advanced);
  router.post('/muhurat/choghadiya', guard, MuhurtaAdvancedController.choghadiya);
  router.post('/muhurat/timings', guard, MuhurtaAdvancedController.timings);

  // Deep reports & PDF dispatch
  router.post('/reports/deep', guard, AstrologyReportsController.generateDeepReport);
  router.get('/reports/:job_id', guard, AstrologyReportsController.getReportStatus);
}
