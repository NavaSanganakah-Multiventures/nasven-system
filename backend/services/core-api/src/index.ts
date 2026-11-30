/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Corporate Identity Number (CIN): U62011MP2026OPC087708
 * Core API Server Entry - Hono.js
 * 100% Pure PostgreSQL, Zero Vendor Lock-in, Dynamic VPS & AppSail Port Bindings.
 */

import { Hono } from 'hono';
import { corsMiddleware } from './middlewares/cors.middleware';
import { observabilityMiddleware } from './middlewares/observability.middleware';
import { metricsHandler } from './core/observability/metrics.handler';
import { authRouter } from './modules/auth/auth.routes';
import { storageRouter } from './modules/storage/storage.routes';
import { crmRouter } from './modules/crm/crm.routes';
import { lmsRouter } from './modules/lms/lms.routes';
import { booksRouter } from './modules/books/books.routes';
import { deskRouter } from './modules/desk/desk.routes';
import { jobsRouter } from './modules/jobs/jobs.routes';
import { socialRouter } from './modules/social/social.routes';
import { callsRouter } from './modules/calls/calls.routes';
import { marketingRouter } from './modules/marketing/marketing.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { systemRouter } from './modules/system/system.routes';
import { hostingRouter } from './modules/hosting/hosting.routes';
import { subscriptionRouter } from './modules/subscriptions/subscription.routes';
import { settingsRouter } from './modules/settings/settings.routes';
import { astrologyRouter } from './modules/astrology/astrology.routes';
import { yagyaRouter } from './modules/yagya/yagya.routes';
import { integrationsRouter } from './modules/integrations/integrations.routes';
import { vedicOsRouter } from './modules/vedic-os/vedic-os.routes';
import { marketplaceRouter } from './modules/marketplace/marketplace.routes';
import { aiStaffRouter } from './modules/ai-staff/ai-staff.routes';
import { portalRouter } from './modules/portal/portal.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { publicRouter } from './modules/public/public.routes';
import { mobileRouter } from './modules/mobile/mobile.routes';
import { db } from './core/db/pool';

export const app = new Hono();

// Global Middlewares
app.use('*', corsMiddleware);
app.use('*', observabilityMiddleware);

// Prometheus scrape endpoint (loopback / METRICS_TOKEN only — see metrics.handler.ts)
app.get('/metrics', metricsHandler);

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
    suite: 'Nasven Suite (CRM, LMS/ERP, Books, Desk, Social, Calls, Marketing, AI, Jobs, Subscriptions, Yagya)',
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

  return process.env.NODE_ENV || 'development';
}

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
      uptime: process.uptime(),
    },
    isDown ? 503 : 200
  );
});

// Standardized Modular REST API Routing Protocol
app.route('/api/v1/auth', authRouter);
app.route('/api/v1/storage', storageRouter);
app.route('/api/v1/crm', crmRouter);
app.route('/api/v1/lms', lmsRouter);
app.route('/api/v1/books', booksRouter);
app.route('/api/v1/desk', deskRouter);
app.route('/api/v1/social', socialRouter);
app.route('/api/v1/calls', callsRouter);
app.route('/api/v1/marketing', marketingRouter);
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
app.route('/api/v1/marketplace', marketplaceRouter);
app.route('/api/v1/ai-staff', aiStaffRouter);
app.route('/api/v1/portal', portalRouter);
app.route('/api/v1/payments', paymentsRouter);
app.route('/api/v1/mobile', mobileRouter);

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
  console.error('[NASVEN-ERROR]', err);
  return c.json(
    {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: err.message || 'An unexpected error occurred',
        // Correlation id lets support trace this failure in the JSON logs.
        requestId: (c.get as unknown as (key: string) => string | undefined)('requestId') || null,
      },
    },
    500
  );
});
