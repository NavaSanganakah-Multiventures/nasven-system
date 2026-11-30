/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Routes (mounted at /api/v1/astrology)
 * Ported from astrology-api reference (Cloudflare Functions) to core-api Hono.
 * Enhanced with authentic Parashari, Jaimini, KP, Tajika & Muhurta engines.
 * Rule 12 compliant: Sub-250 lines.
 */

import { Hono } from 'hono';
import { astrologyAuthMiddleware, astrologyUserMiddleware } from './astrology-auth.middleware';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { AstrologyAuthController } from './auth.controller';
import { AstrologyPlansController } from './plans.controller';
import { AstrologyKundliController } from './kundli.controller';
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
import { AstrologyReportErrorController } from './report-error.controller';
import { YogasDoshasController } from './yogas-doshas.controller';
import { JaiminiKpController } from './jaimini-kp.controller';
import { SadesatiVarshphalController } from './sadesati-varshphal.controller';
import { MuhurtaAdvancedController } from './muhurat-advanced.controller';
import { AstrologyReportsController } from './astrology.reports.controller';
import { AstrologyBillingController } from './billing.controller';
import { AstrologyConsultationsController } from './consultations.controller';
import { AstrologyConsultationsAdminController } from './consultations.admin.controller';

export const astrologyRouter = new Hono();

// Public routes (no credentials)
astrologyRouter.get('/plans', AstrologyPlansController.list);
astrologyRouter.get('/billing/products', AstrologyBillingController.products);
astrologyRouter.post('/auth/register', AstrologyAuthController.register);
astrologyRouter.post('/auth/login', AstrologyAuthController.login);
astrologyRouter.post('/admin/report-error', AstrologyReportErrorController.report);

// Dashboard user routes (Bearer JWT only)
astrologyRouter.post('/billing/checkout', astrologyUserMiddleware, AstrologyBillingController.checkout);
astrologyRouter.post('/billing/verify', astrologyUserMiddleware, AstrologyBillingController.verify);
astrologyRouter.post('/billing/subscribe', astrologyUserMiddleware, AstrologyBillingController.subscribe);
astrologyRouter.get('/auth/me', astrologyUserMiddleware, AstrologyAuthController.me);
astrologyRouter.post('/kundli', astrologyUserMiddleware, AstrologyKundliController.save);
astrologyRouter.get('/kundli', astrologyUserMiddleware, AstrologyKundliController.list);
astrologyRouter.delete('/kundli/:id', astrologyUserMiddleware, AstrologyKundliController.remove);

// Calculation routes (x-api-key OR Bearer + monthly quota)
astrologyRouter.post('/astro', astrologyAuthMiddleware, AstroController.positions);
astrologyRouter.post('/dasha', astrologyAuthMiddleware, DashaController.vimshottari);
astrologyRouter.post('/dasha/ashtottari', astrologyAuthMiddleware, DashaController.ashtottari);
astrologyRouter.post('/dasha/yogini', astrologyAuthMiddleware, DashaController.yogini);
astrologyRouter.post('/gochar', astrologyAuthMiddleware, GocharController.calculate);
astrologyRouter.post('/transit/rashi', astrologyAuthMiddleware, TransitController.rashi);
astrologyRouter.post('/transit/nakshatra', astrologyAuthMiddleware, TransitController.nakshatra);
astrologyRouter.post('/varga', astrologyAuthMiddleware, VargaController.calculate);
astrologyRouter.post('/panchang', astrologyAuthMiddleware, PanchangController.calculate);
astrologyRouter.post('/ephemeris', astrologyAuthMiddleware, EphemerisController.calculate);
astrologyRouter.post('/ashtakvarga', astrologyAuthMiddleware, AshtakvargaController.calculate);
astrologyRouter.post('/shadbala', astrologyAuthMiddleware, ShadbalaController.calculate);
astrologyRouter.post('/bhavachalit', astrologyAuthMiddleware, BhavachalitController.calculate);
astrologyRouter.post('/sankranti', astrologyAuthMiddleware, SankrantiController.calculate);
astrologyRouter.post('/lalkitab', astrologyAuthMiddleware, LalKitabController.calculate);
astrologyRouter.post('/mandochch', astrologyAuthMiddleware, MandochchController.calculate);
astrologyRouter.post('/numerology', astrologyAuthMiddleware, NumerologyController.calculate);
astrologyRouter.post('/reverse', astrologyAuthMiddleware, ReverseController.calculate);
astrologyRouter.post('/chart/svg', astrologyAuthMiddleware, ChartController.svg);
astrologyRouter.post('/matchmaking/ashtakoot', astrologyAuthMiddleware, MatchmakingController.ashtakoot);
astrologyRouter.post('/matchmaking/synastry', astrologyAuthMiddleware, MatchmakingController.synastry);
astrologyRouter.post('/muhurat/vivah', astrologyAuthMiddleware, MuhuratController.vivah);
astrologyRouter.post('/weather/rain', astrologyAuthMiddleware, WeatherController.rain);
astrologyRouter.post('/weather/saptnadi', astrologyAuthMiddleware, WeatherController.saptnadi);
astrologyRouter.post('/bnn/yogas', astrologyAuthMiddleware, BnnController.yogas);
astrologyRouter.post('/bnn/timing', astrologyAuthMiddleware, BnnController.timing);
astrologyRouter.post('/bnn/career-marriage', astrologyAuthMiddleware, BnnController.careerMarriage);

// Enhanced Vedic Astrology Endpoints
astrologyRouter.post('/yogas', astrologyAuthMiddleware, YogasDoshasController.yogas);
astrologyRouter.post('/doshas', astrologyAuthMiddleware, YogasDoshasController.doshas);
astrologyRouter.post('/kundli/comprehensive', astrologyAuthMiddleware, YogasDoshasController.comprehensive);
astrologyRouter.post('/jaimini', astrologyAuthMiddleware, JaiminiKpController.jaimini);
astrologyRouter.post('/kp', astrologyAuthMiddleware, JaiminiKpController.kp);
astrologyRouter.post('/sadesati', astrologyAuthMiddleware, SadesatiVarshphalController.sadesati);
astrologyRouter.post('/varshphal', astrologyAuthMiddleware, SadesatiVarshphalController.varshphal);
astrologyRouter.post('/prashna', astrologyAuthMiddleware, SadesatiVarshphalController.prashna);
astrologyRouter.post('/muhurat/advanced', astrologyAuthMiddleware, MuhurtaAdvancedController.advanced);
astrologyRouter.post('/muhurat/choghadiya', astrologyAuthMiddleware, MuhurtaAdvancedController.choghadiya);
astrologyRouter.post('/muhurat/timings', astrologyAuthMiddleware, MuhurtaAdvancedController.timings);

// Deep Vedic Astrology Reports & PDF Dispatch Pipeline
astrologyRouter.post('/reports/deep', astrologyAuthMiddleware, AstrologyReportsController.generateDeepReport);
astrologyRouter.get('/reports/:job_id', astrologyAuthMiddleware, AstrologyReportsController.getReportStatus);

// Consultancy & Appointment Bookings (Guest + Authenticated + Superadmin)
astrologyRouter.get('/consultations/services', AstrologyConsultationsController.services);
astrologyRouter.get('/consultations/availability', AstrologyConsultationsController.availability);
astrologyRouter.post('/consultations', AstrologyConsultationsController.create);
astrologyRouter.get('/consultations/track/:token', AstrologyConsultationsController.track);
astrologyRouter.get('/consultations/mine', astrologyUserMiddleware, AstrologyConsultationsController.mine);
astrologyRouter.post('/consultations/:id/checkout', AstrologyConsultationsAdminController.checkout);
astrologyRouter.post('/consultations/:id/verify-payment', AstrologyConsultationsAdminController.verifyPayment);
astrologyRouter.get(
  '/consultations/admin',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologyConsultationsAdminController.adminList
);
astrologyRouter.patch(
  '/consultations/admin/:id',
  authMiddleware,
  superAdminOnlyMiddleware(),
  AstrologyConsultationsAdminController.adminUpdate
);
