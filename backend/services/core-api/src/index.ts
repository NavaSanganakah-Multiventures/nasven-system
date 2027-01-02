/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Corporate Identity Number (CIN): U62011MP2026OPC087708
 * Core API Server Entry - Hono.js
 * 100% Pure PostgreSQL, Zero Vendor Lock-in, Dynamic VPS & AppSail Port Bindings.
 */

import { Hono, type Context, type Next } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { SCHEDULER_PATHS } from './middlewares/scheduler-abuse-guard';
import { corsMiddleware } from './middlewares/cors.middleware';
import { observabilityMiddleware } from './middlewares/observability.middleware';
import { metricsHandler } from './core/observability/metrics.handler';
import { logger, sanitizeLogError } from './core/observability/logger';
import { authRouter } from './modules/auth/auth.routes';
import { registrationRouter } from './modules/auth/registration-v2';
import { adminAuthRouter } from './modules/auth/admin-auth.routes';
import { oauthRouter } from './modules/auth/oauth.routes';
import { OidcController } from './modules/auth/oidc.controller';
import { storageRouter } from './modules/storage/storage.routes';
import { jobsRouter } from './modules/jobs/jobs.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { systemRouter } from './modules/system/system.routes';
import { hostingRouter } from './modules/hosting/hosting.routes';
import { subscriptionRouter } from './modules/subscriptions/subscription.routes';
import { settingsRouter } from './modules/settings/settings.routes';
import { astrologyRouter } from './modules/astrology/astrology.routes';
import { astrologyPublicRouter } from './modules/astrology/astrology.public.routes';
import { yagyaRouter } from './modules/yagya/yagya.routes';
import { integrationsRouter } from './modules/integrations/integrations.routes';
import { vedicOsRouter } from './modules/vedic-os/vedic-os.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { publicRouter } from './modules/public/public.routes';
import { mobileRouter } from './modules/mobile/mobile.routes';
import { vartalekhRouter } from './modules/vartalekh/routes';
import { clientWorkRouter } from './modules/client-work/client-work.routes';
import { coworkInternalRouter, coworkOAuthRouter, coworkRouter } from './modules/cowork/cowork.routes';
import { db } from './core/db/pool';
import { env } from './core/config/env';
import { apiRateLimitMiddleware } from './middlewares/api-rate-limit.middleware';

export const app = new Hono();

// Global Middlewares
app.use('*', corsMiddleware);
app.use('*', apiRateLimitMiddleware);
// Bound request memory before any handler reads the body (audit 2026-12-13:
// webhook handlers previously read unbounded bodies before auth/HMAC, and
// the 25 MB storage upload was size-checked only after full buffering).
// Storage uploads get a larger cap; everything else 10 MB.
app.use('*', (c, next) => {
  // The two scheduler routes bound their body themselves (1 KB, 413) after auth: scheduler-auth.middleware.ts.
  if (SCHEDULER_PATHS.has(c.req.path)) return next();
  const maxSize = c.req.path.startsWith('/api/v1/storage/') ? 30 * 1024 * 1024 : 10 * 1024 * 1024;
  return bodyLimit({ maxSize })(c, next);
});
// Rule 23: every admin/console API path carries X-Robots-Tag noindex so
// search engines never cache it, and browsers cannot frame/embed it.
app.use(
  '*',
  async (c: Context, next: Next) => {
    const path = c.req.path;
    if (
      path.startsWith('/api/v1/admin') ||
      path.startsWith('/api/v1/console') ||
      path.startsWith('/api/v1/system') ||
      path.startsWith('/api/v1/hosting') ||
      path.startsWith('/api/v1/settings') ||
      path.startsWith('/api/v1/vartalekh/dashboard') ||
      path.startsWith('/api/v1/client-work/admin') ||
      path.includes('/admin/') ||
      path.includes('/console/')
    ) {
      c.header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
      c.header('X-Frame-Options', 'DENY');
      c.header('Referrer-Policy', 'no-referrer');
    }
    await next();
  }
);
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (env.NODE_ENV === 'production') {
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
});
app.use('*', observabilityMiddleware);

// Prometheus scrape endpoint (loopback / METRICS_TOKEN only — see metrics.handler.ts)
app.get('/metrics', metricsHandler);

// OpenID Connect Discovery & JWKS (RFC 8414 / OIDC Discovery 1.0)
app.get('/.well-known/openid-configuration', OidcController.discovery);
app.get('/.well-known/jwks.json', OidcController.jwks);

// Corporate & System Root Health Endpoint
app.get('/', (c) => {
  return c.json({
    service: 'nasven-backend-core-api',
    brand: 'NASVEN',
    company: 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
    founder: 'Acharya Pandit Dheerendra Tripathi',
    cin: 'U62011MP2026OPC087708',
    status: 'OPERATIONAL',
    version: '1.0.0',
    databaseEngine: 'Pure PostgreSQL (Zero Vendor Lock-In)',
    migrationEngine: 'Enterprise Programmatic DDL Pipeline Active',
    suite: 'Nasven Suite (AI, Jobs, Subscriptions, Yagya, Astrology, Vedic OS)',
    timestamp: new Date().toISOString(),
  });
});

function getEnvironmentMode(hostHeader?: string): string {
  if (hostHeader) {
    const cleanHost = hostHeader.toLowerCase().split(':')[0];

    // Explicit test, dev, staging subdomains, or localhost must always be development
    if (
      cleanHost.startsWith('test.') ||
      cleanHost.startsWith('dev.') ||
      cleanHost.startsWith('staging.') ||
      cleanHost.includes('test') ||
      cleanHost.includes('dev') ||
      cleanHost.includes('localhost') ||
      cleanHost.includes('127.0.0.1')
    ) {
      return 'development';
    }

    // ONLY api.nasven.com is treated as production
    if (cleanHost === 'api.nasven.com') {
      return 'production';
    }
  }

  return env.NODE_ENV;
}

// Liveness probe: process-only, deliberately NO database query. External
// uptime monitors poll this frequently (e.g. every 60s from the GCP helper
// VPS); a DB-backed probe at that cadence would keep Neon compute awake 24/7
// and defeat scale-to-zero. Use /health (below) for DB readiness checks at a
// much lower cadence.
app.get('/live', (c) =>
  c.json({ status: 'UP', uptime: process.uptime(), platform: env.PLATFORM }),
);

app.get('/health', async (c) => {
  const dbHealth = await db.checkHealth();
  const host = c.req.header('host') || c.req.header('x-forwarded-host') || '';
  const currentEnv = getEnvironmentMode(host);
  const isDown = dbHealth.status === 'unhealthy';

  return c.json(
    {
      status: isDown ? 'DOWN' : 'UP',
      database: {
        engine: 'PostgreSQL (Standard TCP/SSL Pool)',
        ...dbHealth,
      },
      environment: currentEnv,
      platform: env.PLATFORM,
      uptime: process.uptime(),
    },
    isDown ? 503 : 200
  );
});

// Standardized Modular REST API Routing Protocol
app.route('/api/v1/auth', authRouter);
app.route('/api/v2/auth', registrationRouter);
app.route('/api/v1/admin/auth', adminAuthRouter);
app.route('/api/v1/oauth', oauthRouter);
app.route('/api/v1/storage', storageRouter);
app.route('/api/v1/public/astrology', astrologyPublicRouter);
app.route('/api/v1/public', publicRouter);
app.route('/api/v1/ai', aiRouter);
app.route('/api/v1/jobs', jobsRouter);
app.route('/api/v1/system', systemRouter);
app.route('/api/v1/hosting', hostingRouter);
app.route('/api/v1/subscriptions', subscriptionRouter);
app.route('/api/v1/settings', settingsRouter);
app.route('/api/v1/astrology', astrologyRouter);
app.route('/api/v1/yagya', yagyaRouter);
app.route('/api/v1/integrations', integrationsRouter);
app.route('/api/v1/vedic-os', vedicOsRouter);
app.route('/api/v1/payments', paymentsRouter);
app.route('/api/v1/mobile', mobileRouter);
app.route('/api/v1/vartalekh', vartalekhRouter);
app.route('/api/v1/client-work', clientWorkRouter);
app.route('/api/v1/cowork/connectors', coworkOAuthRouter);
app.route('/api/v1/cowork/internal', coworkInternalRouter);
app.route('/api/v1/cowork', coworkRouter);

// Standard 404 Handler
app.notFound((c) => {
  return c.json(
    {
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: `Endpoint ${c.req.method} ${c.req.path} not found in Nasven Core API`,
      },
    },
    404
  );
});

// Standard Error Handler
app.onError((err, c) => {
  // Rule 02 §10.2: never dump the raw error object — pg errors carry
  // `detail`/parameters that can hold emails and OTP values. Log a masked
  // single-line JSON event with the correlation id instead.
  logger.error('api.unhandled_error', {
    request_id: (c.get as unknown as (key: string) => string | undefined)('requestId') || 'none',
    route: `${c.req.method} ${c.req.path}`,
    error: sanitizeLogError(err),
  });
  const safeMessage =
    env.NODE_ENV === 'production'
      ? 'An unexpected internal error occurred'
      : err.message || 'An unexpected error occurred';
  return c.json(
    {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: safeMessage,
        // Correlation id lets support trace this failure in the JSON logs.
        requestId: (c.get as unknown as (key: string) => string | undefined)('requestId') || null,
      },
    },
    500
  );
});
