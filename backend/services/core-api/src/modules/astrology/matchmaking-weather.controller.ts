/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Matchmaking / Muhurat / Weather / BNN Controllers
 */

import { Context } from 'hono';
import { calculateAshtakootMilan, calculateBnnYogas, calculateBnnTiming, calculateBnnCareerMarriage } from './bnn-matchmaking.service';
import { calculateDeepSynastry, } from './synastry.service';
import { SynastryProfileInput } from './engine/synastry-profile';
import { calculateVivahMuhurat, MuhuratDetails } from './muhurat.service';
import { calculateRainPrediction, calculateSaptNadi } from './weather.service';
import { ok, fail, successWithMessage, logCalculation, logHistory } from './controller-utils';

export class MatchmakingController {
  public static async ashtakoot(c: Context) {
    try {
      const body = await c.req.json();
      const result = calculateAshtakootMilan(body);
      logCalculation(c, '/api/v1/astrology/matchmaking/ashtakoot', body);
      logHistory('/api/v1/astrology/matchmaking/ashtakoot', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'ASHTAKOOT_CALCULATION_FAILED', err.message, 400);
    }
  }

  public static async synastry(c: Context) {
    try {
      const body = await c.req.json();
      const { boyProfile, girlProfile } = body as {
        boyProfile: SynastryProfileInput;
        girlProfile: SynastryProfileInput;
      };
      if (!boyProfile || !girlProfile || !boyProfile.dateIST || !girlProfile.dateIST) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters: boyProfile and girlProfile with dateIST, lat, lon.', 400);
      }
      const result = calculateDeepSynastry(boyProfile, girlProfile);
      logCalculation(c, '/api/v1/astrology/matchmaking/synastry', body);
      logHistory('/api/v1/astrology/matchmaking/synastry', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'SYNASTRY_CALCULATION_FAILED', err.message, 500);
    }
  }
}

export class MuhuratController {
  public static async vivah(c: Context) {
    try {
      const body = await c.req.json();
      const { boyDetails, girlDetails, startDate, endDate, latitude, longitude } = body as {
        boyDetails: MuhuratDetails;
        girlDetails: MuhuratDetails;
        startDate: string;
        endDate: string;
        latitude: number;
        longitude: number;
      };

      if (!boyDetails || !girlDetails || !startDate || !endDate || latitude === undefined || longitude === undefined) {
        return fail(
          c,
          'INVALID_INPUT',
          'Missing required parameters. Need boyDetails, girlDetails, startDate, endDate, latitude, longitude.',
          400
        );
      }

      const results = calculateVivahMuhurat(boyDetails, girlDetails, startDate, endDate, latitude, longitude);
      logCalculation(c, '/api/v1/astrology/muhurat/vivah', body);
      logHistory('/api/v1/astrology/muhurat/vivah', body, results, c);
      return successWithMessage(c, 'विवाह मुहूर्त गणना सफल (Vivah Muhurat calculation successful)', results);
    } catch (err: any) {
      return fail(c, 'MUHURAT_CALCULATION_FAILED', 'Internal Server Error', 500);
    }
  }
}

export class WeatherController {
  public static async rain(c: Context) {
    try {
      const body = await c.req.json();
      const result = calculateRainPrediction(body);
      logCalculation(c, '/api/v1/astrology/weather/rain', body);
      logHistory('/api/v1/astrology/weather/rain', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'RAIN_PREDICTION_FAILED', err.message, 400);
    }
  }

  public static async saptnadi(c: Context) {
    try {
      const body = await c.req.json();
      const result = calculateSaptNadi(body);
      logCalculation(c, '/api/v1/astrology/weather/saptnadi', body);
      logHistory('/api/v1/astrology/weather/saptnadi', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'SAPTNADI_CALCULATION_FAILED', err.message, 400);
    }
  }
}

export class BnnController {
  public static async yogas(c: Context) {
    try {
      const body = await c.req.json();
      const result = calculateBnnYogas(body);
      logCalculation(c, '/api/v1/astrology/bnn/yogas', body);
      logHistory('/api/v1/astrology/bnn/yogas', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'BNN_YOGAS_FAILED', err.message, 400);
    }
  }

  public static async timing(c: Context) {
    try {
      const body = await c.req.json();
      const result = calculateBnnTiming(body);
      logCalculation(c, '/api/v1/astrology/bnn/timing', body);
      logHistory('/api/v1/astrology/bnn/timing', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'BNN_TIMING_FAILED', err.message, 400);
    }
  }

  public static async careerMarriage(c: Context) {
    try {
      const body = await c.req.json();
      const result = calculateBnnCareerMarriage(body);
      logCalculation(c, '/api/v1/astrology/bnn/career-marriage', body);
      logHistory('/api/v1/astrology/bnn/career-marriage', body, result, c);
      return ok(c, result);
    } catch (err: any) {
      return fail(c, 'BNN_CAREER_MARRIAGE_FAILED', err.message, 400);
    }
  }
}