/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Reverse / Chart SVG Controllers
 */

import { Context } from 'hono';
import { calculateReverse, ReverseInput } from './reverse.service';
import { calculateChartSvg, ChartInput } from './chart.service';
import { ok, fail, logCalculation, logHistory, parseJsonBody } from './controller-utils';

export class ReverseController {
  public static async calculate(c: Context) {
    try {
      const body = await parseJsonBody<ReverseInput>(c);
      const result = calculateReverse(body);
      if (result.error) {
        return fail(c, 'REVERSE_SEARCH_FAILED', result.error, 404);
      }
      logCalculation(c, '/api/v1/astrology/reverse', body);
      logHistory('/api/v1/astrology/reverse', body, result, c);
      return ok(c, result);
    } catch {
      return fail(c, 'REVERSE_SEARCH_FAILED', 'Invalid reverse search input.', 400);
    }
  }
}

export class ChartController {
  public static async svg(c: Context) {
    try {
      const body = await parseJsonBody<ChartInput>(c);
      const svgContent = calculateChartSvg(body);
      logCalculation(c, '/api/v1/astrology/chart/svg', body);
      logHistory('/api/v1/astrology/chart/svg', body, { style: body.style || 'north' }, c);
      return c.body(svgContent, 200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      });
    } catch {
      return fail(c, 'CHART_GENERATION_FAILED', 'Invalid chart input.', 400);
    }
  }
}
