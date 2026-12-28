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
import { ok, fail, successWithMessage, logCalculation, logHistory, parseJsonBody, runCalculation } from './controller-utils';

/**
 * A synastry profile can only compute when dateIST is a string in the
 * service's "DD/MM/YYYY, HH:MM(:SS) AM" shape and lat/lon are finite numbers
 * (the engine feeds them straight to `new Observer`). Anything else threw
 * inside the engine and surfaced as a 500; rejecting it here is a 400.
 */
function isComputableSynastryProfile(profile: SynastryProfileInput | undefined): boolean {
  if (!profile || typeof profile.dateIST !== 'string') return false;
  if (typeof profile.lat !== 'number' || !Number.isFinite(profile.lat)) return false;
  if (typeof profile.lon !== 'number' || !Number.isFinite(profile.lon)) return false;
  const [datePart, timePart] = profile.dateIST.split(', ');
  if (!datePart || !timePart) return false;
  const dateNums = datePart.split('/').map(Number);
  if (dateNums.length < 3 || dateNums.slice(0, 3).some((n) => !Number.isFinite(n))) return false;
  const [time, modifier] = timePart.split(' ');
  if (modifier === undefined) return false;
  const timeNums = time.split(':').map(Number);
  return timeNums.length >= 2 && timeNums.every((n) => Number.isFinite(n));
}

export class MatchmakingController {
  public static async ashtakoot(c: Context) {
    return runCalculation<any, ReturnType<typeof calculateAshtakootMilan>>(c, {
      endpoint: '/api/v1/astrology/matchmaking/ashtakoot',
      errorCode: 'ASHTAKOOT_CALCULATION_FAILED',
      errorStatus: 400,
      compute: (body) => calculateAshtakootMilan(body),
    });
  }

  public static async synastry(c: Context) {
    try {
      const body = await parseJsonBody(c);
      const { boyProfile, girlProfile } = body as {
        boyProfile: SynastryProfileInput;
        girlProfile: SynastryProfileInput;
      };
      if (!boyProfile || !girlProfile || !boyProfile.dateIST || !girlProfile.dateIST) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters: boyProfile and girlProfile with dateIST, lat, lon.', 400);
      }
      if (!isComputableSynastryProfile(boyProfile) || !isComputableSynastryProfile(girlProfile)) {
        return fail(c, 'INVALID_INPUT', 'Missing required parameters: boyProfile and girlProfile with dateIST, lat, lon.', 400);
      }
      if (
        boyProfile.lat < -90 || boyProfile.lat > 90 ||
        girlProfile.lat < -90 || girlProfile.lat > 90 ||
        boyProfile.lon < -180 || boyProfile.lon > 180 ||
        girlProfile.lon < -180 || girlProfile.lon > 180
      ) {
        return fail(c, 'INVALID_INPUT', 'Latitude must be between -90 and 90, and longitude between -180 and 180.', 400);
      }
      const result = calculateDeepSynastry(boyProfile, girlProfile);
      logCalculation(c, '/api/v1/astrology/matchmaking/synastry', body);
      logHistory('/api/v1/astrology/matchmaking/synastry', body, result, c);
      return ok(c, result);
    } catch {
      return fail(c, 'SYNASTRY_CALCULATION_FAILED', 'Synastry calculation failed.', 500);
    }
  }
}

export class MuhuratController {
  public static async vivah(c: Context) {
    try {
      const body = await parseJsonBody(c);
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

      // The service rejects unparseable/reversed ranges and non-numeric
      // coordinates (it feeds them to `new Observer`); those failures were
      // hidden behind a generic 500. Mirror its own checks as honest 400s.
      if (
        typeof latitude !== 'number' || !Number.isFinite(latitude) ||
        typeof longitude !== 'number' || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180
      ) {
        return fail(c, 'INVALID_INPUT', 'Invalid latitude/longitude parameters.', 400);
      }
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return fail(c, 'INVALID_INPUT', 'Invalid start or end date.', 400);
      }
      if (end < start) {
        return fail(c, 'INVALID_INPUT', 'End date cannot be before start date.', 400);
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
    return runCalculation<any, ReturnType<typeof calculateRainPrediction>>(c, {
      endpoint: '/api/v1/astrology/weather/rain',
      errorCode: 'RAIN_PREDICTION_FAILED',
      errorStatus: 400,
      compute: (body) => calculateRainPrediction(body),
    });
  }

  public static async saptnadi(c: Context) {
    return runCalculation<any, ReturnType<typeof calculateSaptNadi>>(c, {
      endpoint: '/api/v1/astrology/weather/saptnadi',
      errorCode: 'SAPTNADI_CALCULATION_FAILED',
      errorStatus: 400,
      compute: (body) => calculateSaptNadi(body),
    });
  }
}

export class BnnController {
  public static async yogas(c: Context) {
    return runCalculation<any, ReturnType<typeof calculateBnnYogas>>(c, {
      endpoint: '/api/v1/astrology/bnn/yogas',
      errorCode: 'BNN_YOGAS_FAILED',
      errorStatus: 400,
      compute: (body) => calculateBnnYogas(body),
    });
  }

  public static async timing(c: Context) {
    return runCalculation<any, ReturnType<typeof calculateBnnTiming>>(c, {
      endpoint: '/api/v1/astrology/bnn/timing',
      errorCode: 'BNN_TIMING_FAILED',
      errorStatus: 400,
      compute: (body) => calculateBnnTiming(body),
    });
  }

  public static async careerMarriage(c: Context) {
    return runCalculation<any, ReturnType<typeof calculateBnnCareerMarriage>>(c, {
      endpoint: '/api/v1/astrology/bnn/career-marriage',
      errorCode: 'BNN_CAREER_MARRIAGE_FAILED',
      errorStatus: 400,
      compute: (body) => calculateBnnCareerMarriage(body),
    });
  }
}
