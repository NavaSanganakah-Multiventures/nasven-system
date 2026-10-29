/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Next.js API Bridge to Core Hono Application
 * Allows full-stack dev server & Cloud Run deployment to execute all REST APIs seamlessly.
 */

import { app } from '@/backend/services/core-api/src/index';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return app.fetch(request);
}

export async function POST(request: Request) {
  return app.fetch(request);
}

export async function PUT(request: Request) {
  return app.fetch(request);
}

export async function PATCH(request: Request) {
  return app.fetch(request);
}

export async function DELETE(request: Request) {
  return app.fetch(request);
}

export async function OPTIONS(request: Request) {
  return app.fetch(request);
}
