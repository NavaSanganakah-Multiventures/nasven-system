/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Environment Configuration
 * 100% Pure PostgreSQL Connection with Validated Supabase Cloud Fallback.
 * Dynamic AppSail and Linux VPS Port Bindings.
 */

const rawDbUrl = process.env.DATABASE_URL?.trim();
const isDbUrlValid = Boolean(
  rawDbUrl &&
  (rawDbUrl.startsWith('postgres://') || rawDbUrl.startsWith('postgresql://')) &&
  rawDbUrl.length > 20
);

const liveDatabaseUrl = isDbUrlValid
  ? (rawDbUrl as string)
  : 'postgres://postgres:APDt%409667226916@db.wuxfierqqkrxjgegormp.supabase.co:5432/postgres';

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(
    process.env.PORT || process.env.X_ZOHO_CATALYST_LISTEN_PORT || 3000
  ),

  // Central Pure PostgreSQL Connection (Active Supabase Cloud -> Linux VPS override)
  DATABASE_URL: liveDatabaseUrl,
  DATABASE_SSL:
    process.env.DATABASE_SSL === 'false'
      ? false
      : true,
  DATABASE_POOL_MAX: Number(process.env.DATABASE_POOL_MAX || 20),

  // Enterprise Database Migration Secret (Protects /api/v1/system/migrations/*)
  MIGRATION_ADMIN_SECRET:
    process.env.MIGRATION_ADMIN_SECRET || 'nasven-migration-secure-key-2026',

  // In-House Authentication (100% In-House, Zero Third-Party Auth)
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || 'nasven_jwt_access_secret_super_secure_key_2026_xyz',
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || 'nasven_jwt_refresh_secret_super_secure_key_2026_abc',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '30d',

  // Python Heavy Worker Internal Integration
  INTERNAL_WORKER_SECRET:
    process.env.INTERNAL_WORKER_SECRET || 'nasven-internal-worker-secret-key-2026',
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
