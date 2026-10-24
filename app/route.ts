/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Root Route Handler - Pure Backend Service Health & Corporate Metadata (Zero UI/Frontend)
 */

import { app } from '@/services/core-api/src/index';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return app.fetch(request);
}
