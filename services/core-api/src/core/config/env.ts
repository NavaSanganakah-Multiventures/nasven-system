/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Environment Configuration
 * 100% Pure PostgreSQL Connection, Dynamic AppSail and Linux VPS Port Bindings.
 */

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(
    process.env.PORT || process.env.X_ZOHO_CATALYST_LISTEN_PORT || 3000
  ),

  // Central Pure PostgreSQL Database Connection (Standard TCP/SSL connection string)
  // Phase 1 (Supabase): Port 6543 (Transaction pooler) or Port 5432 (Session pooler)
  // Phase 2 (Linux VPS): Standard local PostgreSQL on port 5432 with ZERO code changes.
  DATABASE_URL:
    process.env.DATABASE_URL ||
    'postgres://postgres:password@localhost:5432/nasven_db',
  DATABASE_SSL:
    process.env.DATABASE_SSL === 'true' ||
    Boolean(process.env.DATABASE_URL?.includes('supabase.com')),
  DATABASE_POOL_MAX: Number(process.env.DATABASE_POOL_MAX || 20),

  // In-House Authentication (100% In-House, Zero Third-Party Auth)
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || 'nasven-default-access-secret-32-chars-min',
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || 'nasven-default-refresh-secret-32-chars-min',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '30d',

  // Python Heavy Worker Internal Integration
  INTERNAL_WORKER_SECRET:
    process.env.INTERNAL_WORKER_SECRET || 'nasven-internal-worker-secret-key',
  PYTHON_WORKER_URL:
    process.env.PYTHON_WORKER_URL || 'http://127.0.0.1:8001',

  // Unified Storage Driver
  STORAGE_DRIVER: (process.env.STORAGE_DRIVER || 'local_disk') as
    | 'catalyst_filestore'
    | 'local_disk',
  STORAGE_LOCAL_PATH:
    process.env.STORAGE_LOCAL_PATH || '/tmp/nasven_storage/media_vault',
  CATALYST_FOLDER_ID: process.env.CATALYST_FOLDER_ID || '',

  // CORS Origins
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'https://dheetantra.nasven.com',
        'https://navasanganakah.com',
      ],
};
