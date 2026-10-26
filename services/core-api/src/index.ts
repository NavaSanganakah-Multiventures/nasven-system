/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Corporate Identity Number (CIN): U62011MP2026OPC087708
 * Core API Server Entry - Hono.js
 * 100% Pure PostgreSQL, Zero Vendor Lock-in, Dynamic VPS & AppSail Port Bindings.
 */

import { Hono } from 'hono';
import { corsMiddleware } from './middlewares/cors.middleware';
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
import { db } from './core/db/pool';

export const app = new Hono();

// Global Middlewares
app.use('*', corsMiddleware);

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
    suite: 'Nasven Suite (CRM, LMS/ERP, Books, Desk, Social, Calls, Marketing, AI, Jobs)',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', async (c) => {
  const dbHealth = await db.checkHealth();

  return c.json({
    status: 'UP',
    database: {
      engine: 'PostgreSQL (Standard TCP/SSL Pool)',
      ...dbHealth,
    },
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
  });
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
app.route('/api/v1/ai', aiRouter);
app.route('/api/v1/jobs', jobsRouter);
app.route('/api/v1/system', systemRouter);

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
      },
    },
    500
  );
});
