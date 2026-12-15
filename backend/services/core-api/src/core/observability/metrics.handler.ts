/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Prometheus /metrics Exposition Handler
 *
 * Exposes the in-memory registry in the Prometheus text format and refreshes
 * runtime gauges (process, memory, PostgreSQL pool) on every scrape.
 *
 * SECURITY: metrics are internal telemetry. The endpoint answers only when
 *   (a) the scrape arrives directly on the loopback interface (no reverse-proxy
 *       forwarding headers), or
 *   (b) the caller presents `Authorization: Bearer $METRICS_TOKEN`.
 */

import { Context } from 'hono';
import { env } from '../config/env';
import { db } from '../db/pool';
import { CryptoEngine } from '../security/crypto';
import { metrics } from './metrics.registry';

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1', '::ffff:7f00:1']);
const PROXY_HEADERS = ['x-forwarded-for', 'x-real-ip', 'cf-connecting-ip', 'x-forwarded-host'];

const readRemoteAddress = (c: Context): string => {
  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return env?.incoming?.socket?.remoteAddress || '';
};

export const isMetricsScrapeAllowed = (c: Context): boolean => {
  const expectedToken = env.METRICS_TOKEN;
  if (expectedToken) {
    const presented = c.req.header('authorization') || '';
    if (CryptoEngine.safeSecretEqual(presented, `Bearer ${expectedToken}`)) return true;
  }

  // A proxied request (public traffic through Caddy) is never trusted here.
  for (const header of PROXY_HEADERS) {
    if (c.req.header(header)) return false;
  }

  const remote = readRemoteAddress(c);
  return remote !== '' && LOOPBACK_ADDRESSES.has(remote);
};

/** Refreshes the gauges that can only be read at scrape time. */
export const collectRuntimeMetrics = (): void => {
  metrics
    .gauge('nasven_process_uptime_seconds', 'Core API process uptime in seconds')
    .set(process.uptime());

  const memory = process.memoryUsage();
  metrics
    .gauge('nasven_process_memory_bytes', 'Core API process memory usage in bytes', ['type'])
    .set(memory.rss, { type: 'rss' });
  metrics.gauge('nasven_process_memory_bytes', 'Core API process memory usage in bytes', ['type']).set(memory.heapUsed, {
    type: 'heap_used',
  });

  const pool = db.getPoolStats();
  const poolGauge = metrics.gauge(
    'nasven_db_pool_connections',
    'PostgreSQL connection pool state',
    ['state']
  );
  poolGauge.set(pool.total, { state: 'total' });
  poolGauge.set(pool.idle, { state: 'idle' });
  poolGauge.set(pool.waiting, { state: 'waiting' });

  metrics
    .gauge('nasven_db_mock_active', '1 when the in-memory dev mock store is serving queries')
    .set(pool.mode === 'in-memory-mock' ? 1 : 0);
};

export const metricsHandler = async (c: Context) => {
  if (!isMetricsScrapeAllowed(c)) {
    return c.json(
      {
        success: false,
        error: {
          code: 'METRICS_FORBIDDEN',
          message: 'Metrics are exposed only on the loopback interface or with a valid METRICS_TOKEN',
        },
      },
      403
    );
  }

  collectRuntimeMetrics();

  return c.body(metrics.render(), 200, {
    'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
    'Cache-Control': 'no-store',
  });
};
