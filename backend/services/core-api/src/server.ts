/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production Server Listener (Dedicated Linux VPS Custom Server)
 * Zero Vendor Lock-In - Native Hono.js Engine
 */

import { serve } from '@hono/node-server';
import { app } from './index';
import { env } from './core/config/env';
import { EventDispatcher } from './core/events/event.dispatcher';

const listenPort = env.PORT;

serve(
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
    // AI Staff: internal event loop (outbox -> policy runs). Safe to start
    // before any policy exists; it simply finds nothing to do.
    EventDispatcher.start();
  }
);

// Graceful shutdown: stop the event loop before the process exits so a restart
// never leaves an event in RUNNING state.
const shutdown = (signal: string) => {
  console.log(`[NASVEN-SUITE] ${signal} received — stopping event dispatcher`);
  EventDispatcher.stop();
  process.exit(0);
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
