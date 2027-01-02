import { isIP } from 'node:net';

export interface CloudRunRuntimeConfig {
  service: string;
  platform: string;
  runtime: string;
  nodeEnv: string;
  realDb: boolean;
  mockFallback: boolean;
  databaseUrl: string;
  poolMax: number;
  pgSslMode: string;
  rejectUnauthorized: string;
  storageDriver: string;
  explicitBucket: string;
  /** Optional: unset means public uploads fail closed. */
  publicBucket?: string;
  /** Optional: the public bucket's domain. Requires `publicBucket` and https. */
  publicBaseUrl?: string;
  singleBucketTransitional?: boolean;
  r2Endpoint: string;
  r2IdentityPresent: boolean;
  r2CredentialsPresent: boolean;
  adminAllowedIps: string[];
  explicitApiUrl: string;
  explicitOidcIssuer: string;
}

function strictNetworkEntry(entry: string): boolean {
  const [address, prefix, extra] = entry.split('/');
  const family = isIP(address);
  if (!family || extra !== undefined) return false;
  if (prefix === undefined) return true;
  const bits = Number(prefix);
  return /^\d+$/.test(prefix) && Number.isInteger(bits) && bits > 0 &&
    bits <= (family === 4 ? 32 : 128);
}

function strictDatabaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return ['postgres:', 'postgresql:'].includes(url.protocol) &&
      url.hostname.length > 0 && url.searchParams.getAll('sslmode').length === 1 &&
      url.searchParams.get('sslmode') === 'verify-full' &&
      !['sslcert', 'sslkey', 'sslrootcert', 'ssl'].some(key => url.searchParams.has(key));
  } catch { return false; }
}

function httpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}

/**
 * Service startup safety only. K_SERVICE is populated by Cloud Run itself,
 * catching a missing PLATFORM selection. No secrets are logged or fetched.
 * This does not prove the scheduler, trusted ingress, DB identity or tenant
 * isolation; those remain deployment gates. CI synthetic NODE_ENV=test without
 * K_SERVICE and the existing VPS process keep their current configuration.
 */
export function assertCloudRunRuntime(config: CloudRunRuntimeConfig): void {
  const managed = !!config.service.trim() ||
    (config.platform === 'cloud-run' && config.nodeEnv === 'production');
  if (!managed) return;
  const invalid: string[] = [];
  if (config.platform !== 'cloud-run') invalid.push('PLATFORM');
  if (config.runtime !== 'node-vps') invalid.push('RUNTIME');
  if (config.nodeEnv !== 'production') invalid.push('NODE_ENV');
  if (!config.realDb) invalid.push('USE_REAL_DB');
  if (config.mockFallback) invalid.push('ALLOW_MOCK_FALLBACK');
  if (!strictDatabaseUrl(config.databaseUrl)) invalid.push('DATABASE_URL (verify-full TLS required)');
  if ((config.pgSslMode !== '' && config.pgSslMode !== 'verify-full') || config.rejectUnauthorized.toLowerCase() === 'false') {
    invalid.push('database TLS verification');
  }
  const production = config.service === 'nasven-core-api';
  const max = production ? 20 : 5;
  if (!Number.isInteger(config.poolMax) || config.poolMax < 1 || config.poolMax > max) invalid.push('DATABASE_POOL_MAX');
  if (config.storageDriver !== 'r2') invalid.push('STORAGE_DRIVER');
  if (!config.explicitBucket.trim() ||
      (!production && config.explicitBucket.trim() === 'nasven-media')) {
    invalid.push('R2_BUCKET');
  }
  const publicBucket = (config.publicBucket ?? '').trim();
  if (publicBucket &&
      (publicBucket === config.explicitBucket.trim() ||
       (!production && publicBucket === 'nasven-media'))) {
    invalid.push('R2_PUBLIC_BUCKET');
  }
  const publicBaseUrl = (config.publicBaseUrl ?? '').trim();
  if (publicBaseUrl && (!publicBucket || !httpsUrl(publicBaseUrl))) invalid.push('R2_PUBLIC_BASE_URL');
  if (config.singleBucketTransitional) invalid.push('R2_SINGLE_BUCKET_TRANSITIONAL');
  if (!config.r2IdentityPresent || !config.r2CredentialsPresent) invalid.push('R2 configuration');
  if (config.r2Endpoint && !httpsUrl(config.r2Endpoint)) invalid.push('R2_ENDPOINT');
  if (!config.adminAllowedIps.length || !config.adminAllowedIps.every(strictNetworkEntry)) invalid.push('ADMIN_ALLOWED_IPS');
  if (!httpsUrl(config.explicitApiUrl)) invalid.push('API_PUBLIC_URL');
  if (!httpsUrl(config.explicitOidcIssuer)) invalid.push('OIDC_ISSUER');
  if (invalid.length) throw new Error('Cloud Run startup blocked: ' + invalid.join(', '));
}
