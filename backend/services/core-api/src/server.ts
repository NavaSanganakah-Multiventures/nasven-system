/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production Server Listener (Dedicated Linux VPS Custom Server)
 * Zero Vendor Lock-In - Native Hono.js Engine
 */

import { serve } from '@hono/node-server';
import { app } from './index';
import { env } from './core/config/env';
import { db } from './core/db/pool';
import { parseDurationMs } from './core/security/session-policy';
import { EventDispatcher } from './core/events/event.dispatcher';
import { createGracefulShutdown } from './core/runtime/graceful-shutdown';
import { logger } from './core/observability/logger';
import { assertCloudRunRuntime } from './core/runtime/cloud-run-preflight';
import { checkSchedulerAuthAtStartup } from './core/config/env.scheduler';

// Guard the actual managed service before serving any request or starting timers.
assertCloudRunRuntime({
  service: process.env.K_SERVICE || '', platform: env.PLATFORM, runtime: env.RUNTIME,
  nodeEnv: env.NODE_ENV, realDb: env.USE_REAL_DB, mockFallback: env.ALLOW_MOCK_FALLBACK,
  databaseUrl: env.DATABASE_URL, poolMax: env.DB_POOL_MAX,
  pgSslMode: process.env.PGSSLMODE || '', rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED || '',
  storageDriver: env.STORAGE_DRIVER, explicitBucket: process.env.R2_BUCKET || '',
  publicBucket: env.R2_PUBLIC_BUCKET, publicBaseUrl: env.R2_PUBLIC_BASE_URL, singleBucketTransitional: env.R2_SINGLE_BUCKET_TRANSITIONAL,
  r2Endpoint: env.R2_ENDPOINT, r2IdentityPresent: Boolean(env.R2_ACCOUNT_ID || env.R2_ENDPOINT),
  r2CredentialsPresent: Boolean(env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY),
  adminAllowedIps: env.ADMIN_ALLOWED_IPS, explicitApiUrl: process.env.API_PUBLIC_URL || '',
  explicitOidcIssuer: process.env.OIDC_ISSUER || '',
});

checkSchedulerAuthAtStartup();

const listenPort = env.PORT;

const server = serve(
  {
    fetch: app.fetch,
    port: listenPort,
    hostname: '0.0.0.0',
  },
  (info) => {
    const host = env.PLATFORM === 'cloud-run' ? 'Cloud Run (interim)' : 'VPS';
    console.log(
      `[NASVEN-SUITE] Core API Server running on port ${info.port} (${host}, ${env.NODE_ENV})`
    );
    console.log(`[NASVEN-SUITE] Standalone Custom Server listener active.`);
    console.log(
      `[NASVEN-SUITE] In-Built VPS Storage Vault configured: ${env.STORAGE_VAULT_PATH}`
    );
    if (env.NODE_ENV === 'production' && env.ADMIN_ALLOWED_IPS.length === 0) {
      console.warn(
        '[NASVEN-SECURITY] ADMIN_ALLOWED_IPS is unset in production: superadmin routes have no IP perimeter (JWT + DB checks still apply). Set ADMIN_ALLOWED_IPS for defense in depth.'
      );
    }
    // A sub-minute refresh TTL would log every user out almost immediately;
    // sessionPolicy falls back to 90d, and this warning makes that visible.
    if (parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 90 * 24 * 60 * 60 * 1000) < 60_000) {
      console.warn(
        '[NASVEN-SECURITY] JWT_REFRESH_EXPIRES_IN is below one minute; sessionPolicy is using the 90-day default for the refresh TTL.'
      );
    }
    // AI Staff: internal event loop (outbox -> policy runs). Safe to start
    // before any policy exists; it simply finds nothing to do.
    EventDispatcher.start();
  }
);

// Graceful shutdown: stop the event loop, close HTTP server, and drain DB pool.
const shutdown = createGracefulShutdown({
  stopDispatcher: (signal) => {
    console.log(`[NASVEN-SUITE] ${signal} received — stopping event dispatcher`);
    EventDispatcher.stop();
  },
  closeHttp: (done) => { server.close(done); },
  closeDb: () => db.close(),
  reportFailure: (reason, signal) => logger.error('core_api.shutdown_failed', { reason, signal }),
  exit: (code) => process.exit(code),
});
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
