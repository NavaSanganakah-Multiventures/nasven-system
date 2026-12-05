/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Public Routes (mounted at /api/v1/public/astrology)
 *
 * One public namespace for both anonymous tool calls and cached read-only data.
 * The read-only GETs (panchang/muhurat) live in modules/public; this router only
 * adds the calculation POSTs, capped at 50/day/IP and unable to reach a real
 * user's account or quota.
 *
 * Rule 12 compliant: Sub-250 lines.
 */

import { Hono } from 'hono';
import { astrologyPublicMiddleware } from './astrology-public.middleware';
import { registerCalculationRoutes } from './astrology.calculation-routes';

export const astrologyPublicRouter = new Hono();

registerCalculationRoutes(astrologyPublicRouter, astrologyPublicMiddleware);
