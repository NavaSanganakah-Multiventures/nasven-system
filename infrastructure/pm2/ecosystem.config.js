/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production Multi-Port PM2 Process Ecosystem for Sovereign Linux VPS
 * Launches each domain project on its dedicated, isolated internal port
 */

module.exports = {
  apps: [
    // 1. Central API Gateway (Port 3000)
    {
      name: 'nasven-core-api',
      script: 'services/core-api/src/server.ts',
      interpreter: 'node',
      interpreter_args: '--loader tsx',
      cwd: '/home/ubuntu/nasven-system/backend',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },

    // 2. Superadmin Master Console (Port 3100)
    {
      name: 'nasven-admin-portal',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3100',
      cwd: '/home/ubuntu/nasven-system/frontend/apps/admin',
      env: {
        NODE_ENV: 'production',
        PORT: 3100,
      },
    },

    // 3. Public Web Landing Portal (Port 3001)
    {
      name: 'nasven-web-portal',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3001',
      cwd: '/home/ubuntu/nasven-system/frontend/apps/web',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
    },

    // 4. Adityanveshan LMS (Port 3101)
    {
      name: 'nasven-app-lms',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3101',
      cwd: '/home/ubuntu/nasven-system/frontend/apps/lms',
      env: {
        NODE_ENV: 'production',
        PORT: 3101,
      },
    },

    // 5. NASVEN Sovereign CRM (Port 3102)
    {
      name: 'nasven-app-crm',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3102',
      cwd: '/home/ubuntu/nasven-system/frontend/apps/crm',
      env: {
        NODE_ENV: 'production',
        PORT: 3102,
      },
    },

    // 6. NASVEN Books & ERP (Port 3103)
    {
      name: 'nasven-app-books',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3103',
      cwd: '/home/ubuntu/nasven-system/frontend/apps/books',
      env: {
        NODE_ENV: 'production',
        PORT: 3103,
      },
    },

    // 7. Vedic Astrology Engine (Port 3104)
    {
      name: 'nasven-app-astrology',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3104',
      cwd: '/home/ubuntu/nasven-system/frontend/apps/astrology',
      env: {
        NODE_ENV: 'production',
        PORT: 3104,
      },
    },

    // 8. Python Heavy Compute Worker (Port 8000)
    {
      name: 'nasven-heavy-worker',
      script: 'venv/bin/uvicorn',
      args: 'main:app --host 127.0.0.1 --port 8000 --workers 4',
      cwd: '/home/ubuntu/nasven-system/backend/services/heavy-worker',
      interpreter: 'none',
      env: {
        PYTHONPATH: '.',
      },
    },
  ],
};
