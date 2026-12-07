/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration & Unit Test: Rule 17 Sovereign Mobile Offline Sync Engine
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import {
  decidePushAction,
  normalizeAppName,
  validateIncomingEnvelope,
} from '../services/core-api/src/modules/mobile/mobile-sync.logic';
import { env } from '../services/core-api/src/core/config/env';

let passed = 0;
let failed = 0;
let skipped = 0;

function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} — ${detail || 'assertion failed'}`);
    failed++;
  }
}

function skip(name: string, why: string) {
  console.log(`[SKIP] ${name} — ${why}`);
  skipped++;
}

async function req(
  path: string,
  options: { method?: string; token?: string; deviceId?: string; body?: unknown } = {}
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.deviceId) headers['X-Device-ID'] = options.deviceId;
  const res = await app.request(path, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  const ORG = '00000000-0000-0000-0000-000000000001';
  const CLIENT_ID = '550e8400-e29b-41d4-a716-446655440001';
  const CONSULT_ID = '550e8400-e29b-41d4-a716-446655440002';

  // 1. Pure Rule 17 validation & conflict resolver unit checks
  const valid = validateIncomingEnvelope(
    {
      id: CLIENT_ID,
      table: 'clients',
      org_id: ORG,
      created_at: '2026-11-30T04:00:00Z',
      updated_at: '2026-11-30T04:10:00Z',
      payload: { name: 'राघव शर्मा' },
    },
    ORG
  );
  assert(valid.ok, 'validateIncomingEnvelope accepts valid client envelope');

  const wrongOrg = validateIncomingEnvelope(
    {
      id: CLIENT_ID,
      table: 'clients',
      org_id: '00000000-0000-0000-0000-000000000099',
      created_at: '2026-11-30T04:00:00Z',
      updated_at: '2026-11-30T04:10:00Z',
      payload: { name: 'Bad Org' },
    },
    ORG
  );
  assert(!wrongOrg.ok && wrongOrg.reason === 'ORG_MISMATCH', 'validateIncomingEnvelope blocks cross-org envelope');

  const delDecision = decidePushAction(
    {
      is_deleted: true,
      client_updated_at: '2026-11-30T04:05:00Z',
      payload: {},
      device_id: 'dev-a',
    },
    (valid.ok ? valid.value : null)!
  );
  assert(
    delDecision.kind === 'KEEP_DELETED' && delDecision.auditAction === 'DELETE_PROPAGATED',
    'decidePushAction blocks resurrection of deleted records (Rule 17 §4.3)'
  );

  const moneyCheck = validateIncomingEnvelope(
    {
      id: CONSULT_ID,
      table: 'consultations',
      org_id: ORG,
      created_at: '2026-11-30T04:00:00Z',
      updated_at: '2026-11-30T04:20:00Z',
      payload: { client_id: 1, held_on: '2026-11-30', fee_paise: 210000 },
    },
    ORG
  );
  const feeConflict = decidePushAction(
    {
      is_deleted: false,
      client_updated_at: '2026-11-30T04:15:00Z',
      payload: { fee_paise: 110000 },
      device_id: 'dev-a',
    },
    (moneyCheck.ok ? moneyCheck.value : null)!,
    'dev-b'
  );
  assert(
    feeConflict.kind === 'REJECT_CONFLICT' && feeConflict.auditAction === 'CONFLICT_FLAGGED',
    'decidePushAction flags cross-device money edits for manual review'
  );

  const nanTs = decidePushAction(
    {
      is_deleted: false,
      client_updated_at: 'not-a-timestamp',
      payload: {},
      device_id: 'dev-a',
    },
    (valid.ok ? valid.value : null)!,
    'dev-a'
  );
  assert(
    nanTs.kind === 'REJECT_CONFLICT' && nanTs.outcome === 'INVALID_EXISTING_TIMESTAMP',
    'decidePushAction guards unparseable stored timestamps against NaN comparisons'
  );

  const invCheck = validateIncomingEnvelope(
    {
      id: '550e8400-e29b-41d4-a716-446655440003',
      table: 'books_invoices',
      org_id: ORG,
      created_at: '2026-11-30T04:00:00Z',
      updated_at: '2026-11-30T04:20:00Z',
      payload: { invoice_number: 'INV-1', total_amount: 1500, tax_amount: 270, paid_amount: 0 },
    },
    ORG
  );
  assert(
    !invCheck.ok && invCheck.reason === 'UNSUPPORTED_TABLE',
    'validateIncomingEnvelope rejects retired books_invoices sync target'
  );

  const crmContactCheck = validateIncomingEnvelope(
    {
      id: '550e8400-e29b-41d4-a716-446655440004',
      table: 'crm_contacts',
      org_id: ORG,
      created_at: '2026-11-30T04:00:00Z',
      updated_at: '2026-11-30T04:20:00Z',
      payload: { first_name: 'Raghav' },
    },
    ORG
  );
  assert(
    !crmContactCheck.ok && crmContactCheck.reason === 'UNSUPPORTED_TABLE',
    'validateIncomingEnvelope rejects retired crm_contacts sync target'
  );

  const crmDealCheck = validateIncomingEnvelope(
    {
      id: '550e8400-e29b-41d4-a716-446655440005',
      table: 'crm_deals',
      org_id: ORG,
      created_at: '2026-11-30T04:00:00Z',
      updated_at: '2026-11-30T04:20:00Z',
      payload: { title: 'Deal' },
    },
    ORG
  );
  assert(
    !crmDealCheck.ok && crmDealCheck.reason === 'UNSUPPORTED_TABLE',
    'validateIncomingEnvelope rejects retired crm_deals sync target'
  );

  assert(
    normalizeAppName('astrology_offline') === 'astrology_offline' &&
      normalizeAppName('crm_offline') === null &&
      normalizeAppName('books_offline') === null,
    'normalizeAppName keeps astrology_offline and rejects retired crm_offline/books_offline'
  );

  // 2. Auth route guards
  const unauthPush = await req('/api/v1/mobile/sync/push', {
    method: 'POST',
    body: { changes: [] },
  });
  assert(unauthPush.status === 401, 'POST /api/v1/mobile/sync/push requires authentication (401)');

  const unauthPull = await req('/api/v1/mobile/sync/pull');
  assert(unauthPull.status === 401, 'GET /api/v1/mobile/sync/pull requires authentication (401)');

  // 3. Full PostgreSQL sync round-trip when USE_REAL_DB=true
  if (!env.USE_REAL_DB) {
    skip('DB-backed mobile sync push/pull lifecycle', 'set USE_REAL_DB=true to run against PostgreSQL');
  } else {
    const uniq = Date.now();
    const email = `mobile-sync-${uniq}@nasven.com`;
    const reg = await req('/api/v1/auth/register', {
      method: 'POST',
      body: { fullName: 'Mobile Sync Jyotishi', email, password: 'SyncUser@2026Secure' },
    });
    const verify = await req('/api/v1/auth/verify-email', {
      method: 'POST',
      body: { email, otp: reg.json?.data?.devOtp },
    });
    assert(verify.status === 200, 'Mobile sync test user verified their email');
    const login = await req('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password: 'SyncUser@2026Secure' },
    });
    const token = login.json?.data?.tokens?.accessToken as string;
    const orgId = login.json?.data?.activeOrgId as string;
    assert(Boolean(token && orgId), 'Registered user obtained JWT and activeOrgId');

    const crossOrg = await req('/api/v1/mobile/sync/pull?orgId=00000000-0000-0000-0000-000000000099', {
      token,
    });
    assert(crossOrg.status === 403, 'GET /sync/pull blocks unauthorized orgId with 403');

    const push1 = await req('/api/v1/mobile/sync/push', {
      method: 'POST',
      token,
      deviceId: 'dev-a',
      body: {
        app: 'astrology_offline',
        orgId,
        changes: [
          {
            id: CLIENT_ID,
            table: 'clients',
            org_id: orgId,
            created_at: '2026-11-30T04:00:00Z',
            updated_at: '2026-11-30T04:10:00Z',
            payload: { name: 'Raghav Offline Client', dob: '1994-08-15', tob: '09:15:00', place_name: 'Ujjain' },
          },
          {
            id: CONSULT_ID,
            table: 'consultations',
            org_id: orgId,
            created_at: '2026-11-30T04:01:00Z',
            updated_at: '2026-11-30T04:12:00Z',
            payload: { client_sync_id: CLIENT_ID, held_on: '2026-11-30', fee_paise: 110000, mode: 'call' },
          },
        ],
      },
    });
    assert(
      push1.status === 200 && push1.json?.data?.accepted?.length === 2,
      'POST /sync/push persists client & paid consultation atomically'
    );

    const linkRes = await db.query(
      `SELECT id FROM mobile_sync_records
        WHERE org_id = $1 AND app_name = 'astrology_offline'
          AND table_name = 'clients' AND id = $2 LIMIT 1`,
      [orgId, CLIENT_ID]
    );
    const retiredCrm = await db.query(
      `SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'crm_contacts' LIMIT 1`
    );
    assert(
      linkRes.rows.length === 1 && retiredCrm.rows.length === 0,
      'Synced mobile client stays in mobile_sync_records and the retired crm_contacts table is absent'
    );

    const pull1 = await req(`/api/v1/mobile/sync/pull?orgId=${orgId}`, { token });
    assert(
      pull1.status === 200 && pull1.json?.data?.changes?.length >= 2,
      'GET /sync/pull returns pushed envelopes'
    );

    const cursor = encodeURIComponent(pull1.json?.data?.serverTime || '');
    const pull2 = await req(`/api/v1/mobile/sync/pull?orgId=${orgId}&since=${cursor}`, { token });
    assert(
      pull2.status === 200 && pull2.json?.data?.changes?.length === 0,
      'GET /sync/pull with returned serverTime yields zero duplicate rows'
    );

    const feeConflictPush = await req('/api/v1/mobile/sync/push', {
      method: 'POST',
      token,
      deviceId: 'dev-b',
      body: {
        app: 'astrology_offline',
        orgId,
        changes: [
          {
            id: CONSULT_ID,
            table: 'consultations',
            org_id: orgId,
            created_at: '2026-11-30T04:01:00Z',
            updated_at: '2026-11-30T04:20:00Z',
            payload: { client_sync_id: CLIENT_ID, held_on: '2026-11-30', fee_paise: 250000 },
          },
        ],
      },
    });
    assert(
      feeConflictPush.status === 200 && feeConflictPush.json?.data?.rejected?.includes(CONSULT_ID),
      'POST /sync/push rejects cross-device fee change and flags conflict'
    );

    const status = await req(`/api/v1/mobile/sync/status?orgId=${orgId}`, { token });
    assert(
      status.status === 200 && status.json?.data?.conflictRecords === 1,
      'GET /sync/status reports conflict count and audit trail'
    );
  }

  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped`);
  setTimeout(() => process.exit(failed > 0 ? 1 : 0), 25);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
