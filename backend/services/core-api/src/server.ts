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
import { CoworkScheduler } from './modules/cowork/cowork-scheduler';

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
    // Cowork schedules: 30s ticker fires due prompts into LangGraph.
    CoworkScheduler.start();
  }
);

// Graceful shutdown: stop the event loop, close HTTP server, and drain DB pool.
let shuttingDown = false;
const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[NASVEN-SUITE] ${signal} received — stopping event dispatcher`);
  CoworkScheduler.stop();
  EventDispatcher.stop();
  const forceExit = setTimeout(() => process.exit(1), 5000);
  forceExit.unref?.();
  server.close(() => {
    void db.close().finally(() => process.exit(0));
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
