/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * HTTP Observability Middleware
 *
 * 1. Assigns / propagates a correlation id (`X-Request-Id`) for every request.
 * 2. Emits one structured JSON log line per request.
 * 3. Records Prometheus metrics: request counter, latency histogram and
 *    in-flight gauge, labelled with a bounded route pattern.
 */

import { Context, Next } from 'hono';
import crypto from 'crypto';
import { logger } from '../core/observability/logger';
import {
  HTTP_REQUESTS_TOTAL,
  HTTP_REQUEST_DURATION,
  HTTP_REQUESTS_IN_FLIGHT,
  metrics,
} from '../core/observability/metrics.registry';

const EXCLUDED_PATHS = new Set(['/metrics']);
let inFlightCount = 0;

/** Route patterns keep label cardinality bounded (no raw ids in labels). */
const resolveRouteLabel = (c: Context): string => {
  const matched = (c.req as { routePath?: string }).routePath;
  if (matched && matched !== '*') return matched;
  return 'unmatched';
};

export const observabilityMiddleware = async (c: Context, next: Next) => {
  const incomingId = c.req.header('x-request-id');
  const requestId = incomingId && incomingId.length <= 128 ? incomingId : crypto.randomUUID();

  c.set('requestId', requestId);
  c.header('X-Request-Id', requestId);

  const skipMetrics = EXCLUDED_PATHS.has(c.req.path);
  const inFlight = metrics.gauge(
    HTTP_REQUESTS_IN_FLIGHT,
    'HTTP requests currently being processed'
  );
  const counter = metrics.counter(
    HTTP_REQUESTS_TOTAL,
    'Total HTTP requests handled by the Core API',
    ['method', 'route', 'status']
  );
  const durationHistogram = metrics.histogram(
    HTTP_REQUEST_DURATION,
    'HTTP request duration in milliseconds',
    [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000],
    ['method', 'route']
  );

  if (!skipMetrics) {
    inFlightCount += 1;
    inFlight.set(inFlightCount, { state: 'active' });
  }
  const startedAt = Date.now();

  try {
    await next();
  } finally {
    const durationMs = Date.now() - startedAt;
    const route = resolveRouteLabel(c);
    const status = String(c.res.status);
    const method = c.req.method;

    if (!skipMetrics) {
      inFlightCount = Math.max(0, inFlightCount - 1);
      inFlight.set(inFlightCount, { state: 'active' });
      counter.inc({ method, route, status });
      durationHistogram.observe(durationMs, { method, route });
    }

    const user = c.get('user') as { userId?: string; orgId?: string } | undefined;
    const level = Number(status) >= 500 ? 'error' : Number(status) >= 400 ? 'warn' : 'info';

    logger[level]('http_request', {
      request_id: requestId,
      method,
      path: c.req.path,
      route,
      status: Number(status),
      duration_ms: durationMs,
      org_id: user?.orgId ?? null,
      user_id: user?.userId ?? null,
    });
  }
};
