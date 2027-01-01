/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Environment Configuration
 * SECURITY POLICY:
 *  - Production (NODE_ENV=production) NEVER falls back to default secrets.
 *    Missing/weak secrets throw a hard error at first use (fail-fast).
 *  - Non-production environments use clearly-labelled dev-only placeholders.
 */

import { integrations } from './env.integrations';

// Zero-dependency .env loader (Node 20.12+ process.loadEnvFile).
// Existing values NEVER overwritten. Rule 18: on Workers there is no
// filesystem — config arrives via Worker bindings and secrets.
function loadEnvFiles(): void {
  const candidates =
    (process.env.NODE_ENV as string | undefined) === 'staging'
      ? ['.env', '.env.staging']
      : ['.env'];

  for (const file of candidates) {
    try {
      if (typeof process.loadEnvFile === 'function') process.loadEnvFile(file);
    } catch {
      // Optional in CI/dev and impossible on Workers — never crash over it
    }
  }
}

loadEnvFiles();
export function turnstileSetting(key: 'TURNSTILE_SECRET_KEY' | 'TURNSTILE_SITE_KEY' | 'TURNSTILE_HOSTNAMES') {
  return process.env[key];
}

/**
 * True in the Cloudflare Workers runtime. RUNTIME comes from wrangler vars,
 * but some deploy paths set none; without this check the Worker silently took
 * the node-vps branch and dialled 127.0.0.1. The runtime reports itself.
 */
function isCloudflareWorkers(): boolean {
  const nav = (globalThis as { navigator?: { userAgent?: string } }).navigator;
  return typeof nav?.userAgent === 'string' && nav.userAgent === 'Cloudflare-Workers';
}

function resolveSecret(name: string, devFallback: string, minLength = 16): string {
  const value = process.env[name];
  if (value && value.trim().length >= minLength) {
    return value.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `[NASVEN-ENV] SECURITY: Missing or weak ${name} in production. ` +
        `Generate it with 'openssl rand -hex 32' and set it in .env.`
    );
  }
  return devFallback;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  // Explicit non-production NODE_ENV only; unset (defaulted above) must fail
  // closed for credentialed dev allowances such as localhost CORS.
  IS_DEV_LIKE_ENV: (['development', 'test', 'staging'] as string[]).includes(process.env.NODE_ENV ?? ''),
  PORT: Number(process.env.PORT || 3000),

  // Runtime selector (Rule 18 §5.3): the ONLY switch for VPS vs Cloudflare.
  //   RUNTIME=workers   -> worker.ts, Hyperdrive + R2 + Queues
  //   RUNTIME=node-vps  -> server.ts, local pool + disk + SMTP + setInterval
  RUNTIME: (
    process.env.RUNTIME === 'workers' || isCloudflareWorkers() ? 'workers' : 'node-vps'
  ) as 'workers' | 'node-vps',
  // Deployment host: vps = current canonical Linux VPS; cloud-run = planned
  // request-based Cloud Run. Scheduler adapter uses this host setting to
  // disable Node's interval on Cloud Run; an authorized external tick is required.
  // No business/API semantics change. Do not enable this setting on VPS.
  PLATFORM: (process.env.PLATFORM === 'cloud-run' ? 'cloud-run' : 'vps') as
    | 'vps'
    | 'cloud-run',
  // How often the VPS sweeps the outbox. Workers and request-based Cloud Run
  // ignore this: a platform-managed, authenticated trigger drives the job.
  EVENT_DISPATCH_INTERVAL_MS: Number(process.env.EVENT_DISPATCH_INTERVAL_MS || 5000),
  USE_REAL_DB: process.env.USE_REAL_DB === 'true',
  ALLOW_MOCK_FALLBACK: process.env.ALLOW_MOCK_FALLBACK === 'true',

  // Mail leaves over SMTP in both runtimes — no OAuth, no provider REST API.
  // On Workers the SMTP_HOST must be a public submission server on port 465
  // (implicit TLS) or 587 (STARTTLS); port 25 is blocked and 127.0.0.1 does
  // not exist inside a Worker. Example: smtp.zoho.in:465 with an app password.
  SMTP_IS_PUBLIC_SUBMISSION: process.env.SMTP_IS_PUBLIC_SUBMISSION === 'true',

  // Database parameters, consumed only by core/adapters/db/. The Workers
  // adapter ignores these entirely and reads the Hyperdrive binding instead.
  // DATABASE_URL wins when set (managed Postgres such as Neon); otherwise the
  // PG* variables point at the in-built local PostgreSQL.
  DATABASE_URL: (process.env.DATABASE_URL || '').trim(),
  DB_POOL_MAX: Number(process.env.DATABASE_POOL_MAX || 20),
  DB_HOST: process.env.PGHOST || '127.0.0.1',
  DB_PORT: Number(process.env.PGPORT || 5432),
  DB_NAME: process.env.PGDATABASE || 'nasven_db',
  DB_USER: process.env.PGUSER || 'nasven_user',
  get DB_PASSWORD(): string {
    return (process.env.NASVEN_DB_PASSWORD || process.env.PGPASSWORD || '').trim();
  },

  // Enterprise Database Migration Secret (Protects /api/v1/system/migrations/*)
  get MIGRATION_ADMIN_SECRET(): string {
    return resolveSecret('MIGRATION_ADMIN_SECRET', 'dev-only-migration-secret-change-me');
  },

  // Razorpay & Zoho Payments (India) — empty by default until credentials are supplied.
  get RAZORPAY_KEY_ID() { return (process.env.RAZORPAY_KEY_ID || '').trim(); },
  get RAZORPAY_KEY_SECRET() { return (process.env.RAZORPAY_KEY_SECRET || '').trim(); },
  get RAZORPAY_WEBHOOK_SECRET() { return (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(); },
  // Astrology has its own Razorpay account (separate keys + webhook secret).
  get ASTROLOGY_RAZORPAY_KEY_ID() { return (process.env.ASTROLOGY_RAZORPAY_KEY_ID || '').trim(); },
  get ASTROLOGY_RAZORPAY_KEY_SECRET() { return (process.env.ASTROLOGY_RAZORPAY_KEY_SECRET || '').trim(); },
  get ASTROLOGY_RAZORPAY_WEBHOOK_SECRET() { return (process.env.ASTROLOGY_RAZORPAY_WEBHOOK_SECRET || '').trim(); },
  get ZOHO_PAYMENTS_ACCOUNT_ID() { return (process.env.ZOHO_PAYMENTS_ACCOUNT_ID || '').trim(); },
  get ZOHO_PAYMENTS_API_KEY() { return (process.env.ZOHO_PAYMENTS_API_KEY || '').trim(); },
  get ZOHO_PAYMENTS_SIGNING_KEY() { return (process.env.ZOHO_PAYMENTS_SIGNING_KEY || '').trim(); },
  get ZOHO_PAYMENTS_WEBHOOK_SECRET() { return (process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET || '').trim(); },
  get ZOHO_PAYMENTS_CLIENT_ID() { return (process.env.ZOHO_PAYMENTS_CLIENT_ID || '').trim(); },
  get ZOHO_PAYMENTS_CLIENT_SECRET() { return (process.env.ZOHO_PAYMENTS_CLIENT_SECRET || '').trim(); },
  get ZOHO_PAYMENTS_REFRESH_TOKEN() { return (process.env.ZOHO_PAYMENTS_REFRESH_TOKEN || '').trim(); },
  get ZOHO_PAYMENTS_ENV(): 'production' | 'sandbox' {
    return (process.env.ZOHO_PAYMENTS_ENV || '').trim().toLowerCase() === 'sandbox' ? 'sandbox' : 'production';
  },

  // In-House Authentication (100% In-House, Zero Third-Party Auth)
  get JWT_ACCESS_SECRET(): string {
    return resolveSecret('JWT_ACCESS_SECRET', 'dev-only-jwt-access-secret-change-me');
  },
  get JWT_REFRESH_SECRET(): string {
    return resolveSecret('JWT_REFRESH_SECRET', 'dev-only-jwt-refresh-secret-change-me');
  },
  // AI प्रदाता कुंजी एन्क्रिप्शन (JWT_ACCESS_SECRET से स्वतंत्र)
  get AI_KEY_ENCRYPTION_SECRET(): string {
    const dedicated = (process.env.AI_KEY_ENCRYPTION_SECRET || '').trim();
    if (dedicated.length >= 16) return dedicated;
    // Fallback keeps production working before the dedicated secret is provisioned.
    return this.JWT_ACCESS_SECRET;
  },
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '90d',
  SESSION_IDLE_DAYS: Number(process.env.SESSION_IDLE_DAYS) || 30,
  SESSION_ABSOLUTE_DAYS: Number(process.env.SESSION_ABSOLUTE_DAYS) || 180,
  // Python Heavy Worker Internal Integration
  get INTERNAL_WORKER_SECRET(): string {
    return resolveSecret(
      'INTERNAL_WORKER_SECRET',
      'dev-only-internal-worker-secret-change-me'
    );
  },
  PYTHON_WORKER_URL: process.env.PYTHON_WORKER_URL || 'http://127.0.0.1:8000',
  get JITSI_BASE_URL(): string {
    return integrations.jitsiBaseUrl();
  },
  // Optional integrations (push) live in env.integrations.ts.
  get FIREBASE_SERVICE_ACCOUNT_JSON() { return integrations.firebaseServiceAccount(); },

  // 100% In-Built VPS Disk Storage Path (No env config required)
  STORAGE_VAULT_PATH:
    process.env.STORAGE_VAULT_PATH ||
    (process.env.NODE_ENV === 'production' ? '/var/nasven/storage' : './storage_vault'),

  // Storage driver: `local` keeps the disk vault; `r2` stores objects in
  // Cloudflare R2 through the S3-compatible API. The key layout is identical.
  STORAGE_DRIVER: (process.env.STORAGE_DRIVER === 'r2' ? 'r2' : 'local') as
    | 'local'
    | 'r2',
  R2_ACCOUNT_ID: (process.env.R2_ACCOUNT_ID || '').trim(),
  R2_ACCESS_KEY_ID: (process.env.R2_ACCESS_KEY_ID || '').trim(),
  R2_SECRET_ACCESS_KEY: (process.env.R2_SECRET_ACCESS_KEY || '').trim(),
  R2_BUCKET: (process.env.R2_BUCKET || 'nasven-media').trim(),
  R2_ENDPOINT: (process.env.R2_ENDPOINT || '').trim(),
  R2_PUBLIC_BASE_URL: (process.env.R2_PUBLIC_BASE_URL || '').trim(),
  // Sovereign Hosting Panel (dynamic domains, origin certificates, Caddy sync)
  PANEL_STAGING_DIR:
    process.env.PANEL_STAGING_DIR ||
    (process.env.NODE_ENV === 'production' ? '/var/nasven/panel/staging' : './panel_staging'),
  PANEL_HELPER_PATH: process.env.PANEL_HELPER_PATH || '/usr/local/sbin/nasven-caddy-apply',
  PANEL_STATUS_FILE:
    process.env.PANEL_STATUS_FILE || '/var/nasven/panel/status.json',
  // LiveKit WebRTC Configuration (In-House Dedicated VPS WebRTC Gateway)
  LIVEKIT_URL:
    process.env.LIVEKIT_URL ||
    (process.env.NODE_ENV === 'production' ? 'wss://livekit.nasven.com' : 'ws://127.0.0.1:7880'),
  get LIVEKIT_API_KEY(): string {
    return resolveSecret('LIVEKIT_API_KEY', 'dev-only-livekit-key', 12);
  },
  get LIVEKIT_API_SECRET(): string {
    return resolveSecret('LIVEKIT_API_SECRET', 'dev-only-livekit-secret-change-me');
  },

  // Platform Master SMTP Gateway (Zero-Vendor-Lockin Standard SMTP)
  SMTP_HOST: process.env.SMTP_HOST || '127.0.0.1',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM_EMAIL: process.env.SMTP_FROM_EMAIL || 'info@navasanganakah.com',
  SMTP_FROM_NAME: 'NAVASANGANAKAH MULTIVENTURES (NASVEN)',
  // Login console & OpenID Connect (OIDC) provider settings
  ACCOUNT_LOGIN_URL:
    (process.env.ACCOUNT_LOGIN_URL || '').trim() ||
    (process.env.NODE_ENV === 'production'
      ? 'https://account.nasven.com/login'
      : 'http://localhost:3108/login'),
  OIDC_ISSUER: (process.env.OIDC_ISSUER || (process.env.NODE_ENV === 'production' ? 'https://api.nasven.com' : '')).trim(),
  API_PUBLIC_URL: (process.env.API_PUBLIC_URL || (process.env.NODE_ENV === 'production' ? 'https://api.nasven.com' : `http://localhost:${Number(process.env.PORT || 3000)}`)).trim().replace(/\/+$/, ''),
  OIDC_PRIVATE_KEY: (process.env.OIDC_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim(),
  OIDC_KEY_ID: (process.env.OIDC_KEY_ID || 'nasven-oidc-1').trim(),

  // Client-work integrations: GitHub connect (client portal) + internal
  // scraper. Empty = feature off (connect -> 503, scrape jobs stay queued).
  CLIENT_PORTAL_URL: (process.env.CLIENT_PORTAL_URL || 'https://client.nasven.com').trim(),
  get COWORK_GITHUB_CLIENT_ID() { return (process.env.COWORK_GITHUB_CLIENT_ID || process.env.GITHUB_OAUTH_CLIENT_ID || '').trim(); },
  get COWORK_GITHUB_CLIENT_SECRET() { return (process.env.COWORK_GITHUB_CLIENT_SECRET || process.env.GITHUB_OAUTH_CLIENT_SECRET || '').trim(); },
  get CRAWL4AI_BASE_URL() { return (process.env.CRAWL4AI_BASE_URL || '').trim(); },
  get CRAWL4AI_API_TOKEN() { return (process.env.CRAWL4AI_API_TOKEN || '').trim(); },

  // CORS Origins
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'https://navasanganakah.com',
        'https://api.nasven.com',
      ],

  // Superadmin IP perimeter (empty = no IP restriction; set in production).
  ADMIN_ALLOWED_IPS: process.env.ADMIN_ALLOWED_IPS
    ? process.env.ADMIN_ALLOWED_IPS.split(',').map((ip) => ip.trim()).filter(Boolean)
    : [],
  ADMIN_EMERGENCY_KEY: process.env.ADMIN_EMERGENCY_KEY || '',
  get METRICS_TOKEN(): string { return (process.env.METRICS_TOKEN || '').trim(); }, // /metrics token (Rule 15); empty = disabled
  // VartaLekh integration key (x-integration-key); empty = publish disabled (fail-closed).
  get VARTALEKH_INTEGRATION_KEY(): string { return (process.env.VARTALEKH_INTEGRATION_KEY || '').trim(); },

  // Legacy Portal key compatibility (portal retired in D3)
  get PORTAL_ENCRYPTION_KEY(): string {
    return resolveSecret('PORTAL_ENCRYPTION_KEY', 'dev-only-portal-encryption-key-change-me', 32);
  },
  get PORTAL_ENCRYPTION_KEY_PREVIOUS(): string {
    return (process.env.PORTAL_ENCRYPTION_KEY_PREVIOUS || '').trim();
  },
  get PORTAL_ENCRYPTION_KEY_VERSION(): number {
    const version = Number(process.env.PORTAL_ENCRYPTION_KEY_VERSION || 1);
    return Number.isInteger(version) && version > 0 ? version : 1;
  },
};