/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production Server Listener (Zoho Catalyst AppSail & Dedicated Linux VPS)
 * Dynamic port binding via PORT and X_ZOHO_CATALYST_LISTEN_PORT.
 */

import { serve } from '@hono/node-server';
import { app } from './index';
import { env } from './core/config/env';

const listenPort = env.PORT;

serve(
  {
    fetch: app.fetch,
    port: listenPort,
  },
  (info) => {
    console.log(
      `[NASVEN-SUITE] Core API Server running on port ${info.port} (${env.NODE_ENV})`
    );
    console.log(`[NASVEN-SUITE] Dynamic AppSail & Linux VPS Port Binding active.`);
    console.log(
      `[NASVEN-SUITE] Unified Storage Driver configured: ${env.STORAGE_DRIVER}`
    );
  }
);
