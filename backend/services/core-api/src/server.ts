/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production Server Listener (Dedicated Linux VPS Custom Server)
 * Zero Vendor Lock-In - Native Hono.js Engine
 */

import { serve } from '@hono/node-server';
import { app } from './index';
import { env } from './core/config/env';

const listenPort = env.PORT;

serve(
  {
    fetch: app.fetch,
    port: listenPort,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(
      `[NASVEN-SUITE] Dedicated VPS Core API Server running on port ${info.port} (${env.NODE_ENV})`
    );
    console.log(`[NASVEN-SUITE] Standalone Custom Server listener active.`);
    console.log(
      `[NASVEN-SUITE] In-Built VPS Storage Vault configured: ${env.STORAGE_VAULT_PATH}`
    );
  }
);
