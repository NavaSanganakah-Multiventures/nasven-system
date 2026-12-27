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
import { dataPackRouter } from './data-pack.routes';
import { createGrahaLaghavaRouter } from './grahalaghava.routes';

export const astrologyPublicRouter = new Hono();

// Read-only canonical Drik data pack (manifest + allowlisted verified files).
astrologyPublicRouter.route('/data-pack', dataPackRouter);

// Isolated pure Graha Laghava (Khemraj 1925) source-only routes (no Drik mixing).
astrologyPublicRouter.route(
  '/grahalaghava',
  createGrahaLaghavaRouter(astrologyPublicMiddleware)
);

registerCalculationRoutes(astrologyPublicRouter, astrologyPublicMiddleware);
