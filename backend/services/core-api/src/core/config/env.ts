/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Environment Configuration
 * 100% Dedicated Linux VPS Custom Server
 * In-Built Local PostgreSQL Engine & In-Built VPS Local Storage (Zero Envs)
 */

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),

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

  // 100% In-Built VPS Disk Storage Path (No env config required)
  STORAGE_VAULT_PATH:
    process.env.STORAGE_VAULT_PATH ||
    (process.env.NODE_ENV === 'production' ? '/var/nasven/storage' : './storage_vault'),

  // LiveKit WebRTC Configuration (In-House Dedicated VPS WebRTC Gateway)
  LIVEKIT_URL:
    process.env.LIVEKIT_URL ||
    (process.env.NODE_ENV === 'production' ? 'wss://api.nasven.com/livekit' : 'ws://127.0.0.1:7880'),
  LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY || 'nasven_livekit_key_2026',
  LIVEKIT_API_SECRET:
    process.env.LIVEKIT_API_SECRET || 'nasven_livekit_secret_2026_super_secure',

  // Platform Master SMTP Gateway (Zero-Vendor-Lockin Standard SMTP)
  SMTP_HOST: process.env.SMTP_HOST || '127.0.0.1',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM_EMAIL: process.env.SMTP_FROM_EMAIL || 'info@navasanganakah.com',
  SMTP_FROM_NAME: 'NAVASANGANAKAH MULTIVENTURES (NASVEN)',

  // CORS Origins
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'https://dheetantra.nasven.com',
        'https://navasanganakah.com',
        'https://api.nasven.com',
      ],
};
