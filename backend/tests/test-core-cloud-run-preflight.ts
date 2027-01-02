import assert from 'node:assert/strict';
import { assertCloudRunRuntime, type CloudRunRuntimeConfig } from '../services/core-api/src/core/runtime/cloud-run-preflight';

export function checkCloudRunPreflight() {
  const fixture: CloudRunRuntimeConfig = {
    service: 'nasven-core-api-staging', platform: 'cloud-run', runtime: 'node-vps',
    nodeEnv: 'production', realDb: true, mockFallback: false,
    databaseUrl: 'postgresql://fixture.invalid/test?sslmode=verify-full', poolMax: 5,
    pgSslMode: '', rejectUnauthorized: '', storageDriver: 'r2',
    explicitBucket: 'fixture-staging', r2Endpoint: 'https://storage.fixture.invalid',
    r2IdentityPresent: true, r2CredentialsPresent: true,
    adminAllowedIps: ['192.0.2.20', '2001:db8::/48'],
    explicitApiUrl: 'https://api.fixture.invalid', explicitOidcIssuer: 'https://api.fixture.invalid',
  };
  assert.doesNotThrow(() => assertCloudRunRuntime(fixture));
  const cases: [Partial<CloudRunRuntimeConfig>, RegExp][] = [
    [{platform:'vps'}, /PLATFORM/],
    [{runtime:'workers'}, /RUNTIME/],
    [{nodeEnv:'development'}, /NODE_ENV/],
    [{realDb:false}, /USE_REAL_DB/],
    [{mockFallback:true}, /ALLOW_MOCK_FALLBACK/],
    [{databaseUrl:'postgresql://fixture.invalid/test?sslmode=disable'}, /DATABASE_URL/],
    [{databaseUrl:'postgresql://fixture.invalid/test?sslmode=verify-full&sslmode=disable'}, /DATABASE_URL/],
    [{databaseUrl:'postgresql://fixture.invalid/test?sslmode=verify-full&sslrootcert=/tmp/rogue'}, /DATABASE_URL/],
    [{rejectUnauthorized:'false'}, /database TLS verification/],
    [{pgSslMode:'no-verify'}, /database TLS verification/],
    ...['disable','require','verify-ca'].map(pgSslMode => [{pgSslMode}, /database TLS verification/] as [Partial<CloudRunRuntimeConfig>, RegExp]),
    ...[0,-1,1.5,NaN].map(poolMax => [{poolMax}, /DATABASE_POOL_MAX/] as [Partial<CloudRunRuntimeConfig>, RegExp]),
    [{explicitBucket:' nasven-media '}, /R2_BUCKET/],
    [{service:'preview', explicitBucket:'nasven-media'}, /R2_BUCKET/],
    [{service:'preview', poolMax:6}, /DATABASE_POOL_MAX/],
    [{poolMax:6}, /DATABASE_POOL_MAX/],
    [{storageDriver:'local'}, /STORAGE_DRIVER/],
    [{explicitBucket:''}, /R2_BUCKET/],
    [{explicitBucket:'nasven-media'}, /R2_BUCKET/],
    [{publicBucket:'fixture-staging'}, /R2_PUBLIC_BUCKET/],
    [{publicBucket:'nasven-media'}, /R2_PUBLIC_BUCKET/],
    [{publicBaseUrl:'https://files.fixture.invalid'}, /R2_PUBLIC_BASE_URL/],
    [{publicBucket:'fixture-staging-public',publicBaseUrl:'http://files.fixture.invalid'}, /R2_PUBLIC_BASE_URL/],
    [{publicBucket:'fixture-staging-public',publicBaseUrl:'https://user:pw@files.fixture.invalid'}, /R2_PUBLIC_BASE_URL/],
    [{publicBucket:'fixture-staging-public',publicBaseUrl:'not a url'}, /R2_PUBLIC_BASE_URL/],
    [{singleBucketTransitional:true}, /R2_SINGLE_BUCKET_TRANSITIONAL/],
    [{r2CredentialsPresent:false}, /R2 configuration/],
    [{r2Endpoint:'http://fixture.invalid'}, /R2_ENDPOINT/],
    [{adminAllowedIps:[]}, /ADMIN_ALLOWED_IPS/],
    [{adminAllowedIps:['*']}, /ADMIN_ALLOWED_IPS/],
    [{adminAllowedIps:['0.0.0.0/0']}, /ADMIN_ALLOWED_IPS/],
    [{adminAllowedIps:['::/0']}, /ADMIN_ALLOWED_IPS/],
    [{adminAllowedIps:['192.0.2.0/24junk']}, /ADMIN_ALLOWED_IPS/],
    [{explicitApiUrl:''}, /API_PUBLIC_URL/],
    [{explicitOidcIssuer:''}, /OIDC_ISSUER/],
  ];
  for (const [patch, error] of cases) assert.throws(() => assertCloudRunRuntime({...fixture,...patch}), error);
  assert.doesNotThrow(() => assertCloudRunRuntime({...fixture,publicBucket:'fixture-staging-public'}));
  assert.doesNotThrow(() => assertCloudRunRuntime({...fixture,publicBucket:'fixture-staging-public',publicBaseUrl:'https://files.fixture.invalid/'}));
  assert.doesNotThrow(() => assertCloudRunRuntime({...fixture,service:'nasven-core-api',poolMax:20,explicitBucket:'nasven-media',pgSslMode:'verify-full'}));
  // Nothing about a malformed URL or auth name is included in the error.
  assert.throws(() => assertCloudRunRuntime({...fixture,databaseUrl:'fixture-marker-not-a-url'}), e =>
    e instanceof Error && !e.message.includes('fixture-marker-not-a-url'));
  assert.doesNotThrow(() => assertCloudRunRuntime({...fixture,service:'',platform:'vps',realDb:false,storageDriver:'local'}));
  assert.doesNotThrow(() => assertCloudRunRuntime({...fixture,service:'',nodeEnv:'test',realDb:false,storageDriver:'local'}));
  console.log('[PASS] Cloud Run startup preflight: misconfiguration rejects, VPS/test compatibility');
}
