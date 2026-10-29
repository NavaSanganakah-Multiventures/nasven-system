/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Health Endpoint Route Handler
 */

import { app } from '@/backend/services/core-api/src/index';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return app.fetch(request);
}
