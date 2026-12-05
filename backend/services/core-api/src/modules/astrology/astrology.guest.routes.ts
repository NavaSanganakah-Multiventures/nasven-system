/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Guest Routes (mounted at /api/v1/guest/astrology)
 *
 * Anonymous trial surface for the website tools. Same controllers as the
 * metered product, but guarded by the 50/day/IP guest limit and never able to
 * reach a real user's account or quota.
 *
 * Rule 12 compliant: Sub-250 lines.
 */

import { Hono } from 'hono';
import { astrologyGuestMiddleware } from './astrology-guest.middleware';
import { registerCalculationRoutes } from './astrology.calculation-routes';

export const astrologyGuestRouter = new Hono();

registerCalculationRoutes(astrologyGuestRouter, astrologyGuestMiddleware);
