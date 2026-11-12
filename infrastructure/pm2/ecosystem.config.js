/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production Multi-Port PM2 Process Ecosystem for Sovereign Linux VPS
 * Launches each domain project on its dedicated, isolated internal port
 *
 * Monorepo layout on VPS: /home/ubuntu/nasven-backend/
 *   backend/services/core-api/           -> Hono API (Port 3000)
 *   frontend/apps/<app>/                 -> Next.js apps (Ports 3100+)
 *   infrastructure/                      -> Caddy, LiveKit, scripts
 *
 * NOTE: Entries for apps not yet built (web, books, astrology, desk,
 *       heavy-worker) are commented out — uncomment only after the app
 *       exists and `npm install`/`next build` has been run for it.
 */

module.exports = {
  apps: [
    // 1. Central API Gateway (Port 3000) — runs TypeScript directly via tsx
    {
      name: 'nasven-core-api',
      script: 'node_modules/.bin/tsx',
      args: 'backend/services/core-api/src/server.ts',
      interpreter: 'node',
      cwd: '/home/ubuntu/nasven-backend',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },

    // 2. Superadmin Master Console (Port 3100)
    // Requires: npm --prefix frontend/apps/admin install && next build
    {
      name: 'nasven-admin-portal',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3100',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/admin',
      env: {
        NODE_ENV: 'production',
        PORT: 3100,
      },
    },

    // 3. Adityanveshan LMS (Port 3101)
    // Requires: npm --prefix frontend/apps/lms install && next build
    {
      name: 'nasven-app-lms',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3101',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/lms',
      env: {
        NODE_ENV: 'production',
        PORT: 3101,
      },
    },

    // 4. NASVEN Sovereign CRM (Port 3102)
    // Requires: npm --prefix frontend/apps/crm install && next build
    {
      name: 'nasven-app-crm',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3102',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/crm',
      env: {
        NODE_ENV: 'production',
        PORT: 3102,
      },
    },

    // 5. Public Web Landing Portal (Port 3001) — static export served by server.js
    {
      name: 'nasven-site',
      script: 'server.js',
      interpreter: 'node',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/nasven-site',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
    },

    // 6. NAVASANGANAKAH Corporate Site (Port 3002) — Next.js standalone
    {
      name: 'navasanganakah-site',
      script: 'scripts/start.mjs',
      interpreter: 'node',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/navasanganakah-site',
      env: {
        NODE_ENV: 'production',
        PORT: 3002,
        HOSTNAME: '127.0.0.1',
        APP_URL: 'https://www.navasanganakah.com',
      },
    },

    // 7. Yagya Ashram Official Site (Port 3105) — Next.js server app
    {
      name: 'nasven-app-yagya-ashram',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3105',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/yagya-ashram',
      env: {
        NODE_ENV: 'production',
        PORT: 3105,
      },
    },

    // ------------------------------------------------------------------
    // PENDING APPLICATIONS — uncomment when the app code ships:
    // ------------------------------------------------------------------

    // 7. NASVEN Books & ERP (Port 3103)
    {
      name: 'nasven-app-books',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3103',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/books',
      env: {
        NODE_ENV: 'production',
        PORT: 3103,
      },
    },

    // 8. Vedic Astrology Engine (Port 3104)
    {
      name: 'nasven-app-astrology',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3104',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/astrology',
      env: {
        NODE_ENV: 'production',
        PORT: 3104,
      },
    },

    // 9. NASVEN Marketplace & Extensions Portal (Port 3106)
    {
      name: 'nasven-app-marketplace',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3106',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/marketplace',
      env: {
        NODE_ENV: 'production',
        PORT: 3106,
      },
    },

    // 10. NASVEN Standalone Client Portal (Port 3107)
    // Dedicated client-facing self-service deliverables & integrations vault
    {
      name: 'nasven-app-portal',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3107',
      cwd: '/home/ubuntu/nasven-backend/frontend/apps/portal',
      env: {
        NODE_ENV: 'production',
        PORT: 3107,
      },
    },

    // 9. Python Heavy Compute Worker (Port 8000) — Standalone FastAPI Background Engine
    {
      name: 'nasven-heavy-worker',
      script: 'venv/bin/uvicorn',
      args: 'app.main:app --host 127.0.0.1 --port 8000 --workers 2',
      cwd: '/home/ubuntu/nasven-backend/backend/services/heavy-worker',
      interpreter: 'none',
      env: {
        PYTHONPATH: '.',
        PORT: 8000,
      },
    },
  ],
};