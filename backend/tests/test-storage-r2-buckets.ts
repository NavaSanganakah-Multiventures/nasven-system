/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: two R2 buckets. `public/` keys use the public bucket, everything
 * else the private one; public uploads fail closed without a public bucket;
 * private reads are a short-lived presigned URL on the private bucket and the
 * API never proxies the bytes.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-storage-r2-buckets.ts
 */
import assert from 'node:assert/strict';

process.env.STORAGE_DRIVER = 'r2';
process.env.R2_ENDPOINT = 'https://r2.fixture.invalid';
process.env.R2_ACCESS_KEY_ID = 'fixture-access-id';
process.env.R2_SECRET_ACCESS_KEY = 'fixture-signing-value';
process.env.R2_BUCKET = 'fixture-private';
process.env.R2_PUBLIC_BUCKET = 'fixture-public';
process.env.R2_PUBLIC_BASE_URL = 'https://files.fixture.invalid/';

async function main() {
  const { Hono } = await import('hono');
  const { env } = await import('../services/core-api/src/core/config/env.ts');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { R2StorageAdapter, bucketForKey } = await import('../services/core-api/src/core/adapters/storage/storage.r2.ts');
  const { presignR2GetUrl } = await import('../services/core-api/src/core/adapters/storage/r2-signer.ts');
  const { setStorageAdapter } = await import('../services/core-api/src/core/adapters/storage/index.ts');
  const { StorageController } = await import('../services/core-api/src/modules/storage/storage.controller.ts');

  const adapter = new R2StorageAdapter();
  setStorageAdapter(adapter);

  // Record every outgoing R2 call; the bucket is the first path segment.
  const calls: { method: string; bucket: string; key: string }[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: any, init: any) => {
    const url = new URL(String(input));
    const [bucket, ...rest] = url.pathname.slice(1).split('/');
    calls.push({ method: init?.method || 'GET', bucket, key: rest.join('/') });
    return new Response(init?.method === 'GET' ? 'bytes' : '', { status: 200 });
  }) as typeof fetch;

  try {
    // 1. write / read / delete follow the zone.
    const pub = await adapter.saveFile(Buffer.from('p'), 'a.png', 'org1', true);
    const priv = await adapter.saveFile(Buffer.from('q'), 'b.pdf', 'org1', false);
    assert.ok(pub.storageKey.startsWith('public/org1/') && priv.storageKey.startsWith('private/org1/'), 'key zone prefix unchanged');
    await adapter.getFile(pub.storageKey);
    await adapter.getFile(priv.storageKey);
    await adapter.deleteFile(pub.storageKey);
    await adapter.deleteFile(priv.storageKey);
    const want = (key: string, bucket: string) =>
      calls.filter((c) => c.key === key).every((c) => c.bucket === bucket) && calls.some((c) => c.key === key);
    assert.ok(want(pub.storageKey, 'fixture-public'), 'public key only touches the public bucket');
    assert.ok(want(priv.storageKey, 'fixture-private'), 'private key only touches the private bucket');
    assert.equal(calls.filter((c) => c.key === pub.storageKey).map((c) => c.method).join(), 'PUT,GET,DELETE');
    assert.equal(calls.filter((c) => c.key === priv.storageKey).map((c) => c.method).join(), 'PUT,GET,DELETE');
    assert.equal(bucketForKey('other/legacy.bin'), 'fixture-private', 'unknown zone falls to the private bucket');
    console.log('[PASS] write/read/delete routed by zone');

    // 2. no public bucket: public fails closed, private keeps working.
    env.R2_PUBLIC_BUCKET = '';
    calls.length = 0;
    await assert.rejects(adapter.saveFile(Buffer.from('p'), 'a.png', 'org1', true), /fail-closed|not configured/);
    await assert.rejects(adapter.getFile('public/org1/x.png'), /not configured/);
    assert.equal(calls.length, 0, 'nothing reaches R2 for a public key without a public bucket');
    await adapter.saveFile(Buffer.from('q'), 'b.pdf', 'org1', false);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].bucket, 'fixture-private');
    env.R2_SINGLE_BUCKET_TRANSITIONAL = true;
    assert.equal(bucketForKey('public/org1/x.png'), 'fixture-private', 'explicit transitional switch only');
    env.R2_SINGLE_BUCKET_TRANSITIONAL = false;
    env.R2_PUBLIC_BUCKET = 'fixture-private';
    assert.throws(() => bucketForKey('public/org1/x.png'), /must differ/);
    env.R2_PUBLIC_BUCKET = 'fixture-public';
    console.log('[PASS] public upload fails closed without a public bucket');

    // 3. presigned URL shape and lifetime.
    const creds = { accountId: '', accessKeyId: 'fixture-access-id', secretAccessKey: 'fixture-signing-value', bucket: 'fixture-private', endpoint: 'https://r2.fixture.invalid' };
    const now = new Date('2027-01-02T10:00:00Z');
    const signed = presignR2GetUrl({ storageKey: 'private/org1/r.pdf', credentials: creds, expiresSeconds: 86_400, responseContentDisposition: 'inline; filename="r.pdf"', responseContentType: 'application/pdf', now });
    const u = new URL(signed.url);
    assert.equal(u.pathname, '/fixture-private/private/org1/r.pdf');
    assert.equal(u.searchParams.get('X-Amz-Expires'), '300', 'lifetime is capped at 5 minutes');
    assert.equal(signed.expiresAt.getTime() - now.getTime(), 300_000);
    assert.equal(u.searchParams.get('response-content-disposition'), 'inline; filename="r.pdf"');
    assert.equal(u.searchParams.get('response-content-type'), 'application/pdf');
    assert.equal(u.searchParams.get('X-Amz-SignedHeaders'), 'host');
    assert.match(u.searchParams.get('X-Amz-Signature') || '', /^[0-9a-f]{64}$/);
    assert.equal(presignR2GetUrl({ storageKey: 'private/org1/r.pdf', credentials: creds, expiresSeconds: 60, now }).url.includes('X-Amz-Expires=60'), true);
    assert.throws(() => presignR2GetUrl({ storageKey: 'k', credentials: creds, expiresSeconds: 0, now }));
    // Known answer, cross-checked once against botocore's S3SigV4QueryAuth.
    const vector = presignR2GetUrl({
      storageKey: 'private/o/my file.pdf',
      credentials: { accountId: '', accessKeyId: 'AKFIXTURE', secretAccessKey: 'fixturesecret', bucket: 'b1', endpoint: 'https://r2.fixture.invalid' },
      expiresSeconds: 300,
      responseContentDisposition: 'inline; filename="a%20b.pdf"',
      responseContentType: 'application/pdf',
      now,
    });
    assert.ok(vector.url.endsWith('X-Amz-Signature=7891eb5259974ab068b7ae629c4b9ca173a5ad9023b3b9c5b772fb92401bc070'), 'SigV4 known answer');
    assert.ok(!signed.url.includes('fixture-signing-value'), 'secret never appears in the URL');
    console.log('[PASS] presigned URL is private-bucket, <= 5 minutes, carries disposition and type');

    // 4. controller: private GET.
    const ORG = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const F_PRIV = '11111111-1111-4111-8111-111111111111';
    const F_PUB = '22222222-2222-4222-8222-222222222222';
    const records: Record<string, any> = {
      [F_PRIV]: { id: F_PRIV, org_id: ORG, uploaded_by: 'u-owner', is_public: false, storage_key: 'private/org1/r.pdf', mime_type: 'application/pdf', file_name: 'report card.pdf' },
      [F_PUB]: { id: F_PUB, org_id: ORG, uploaded_by: 'u-owner', is_public: true, storage_key: 'public/org1/logo.png', mime_type: 'image/png', file_name: 'logo.png' },
    };
    (db as any).query = async (sql: string, params: any[] = []) => {
      if (sql.includes('FROM media_files')) return { rows: records[params[0]] ? [records[params[0]]] : [] };
      if (sql.startsWith('INSERT INTO media_files')) return { rows: [{ id: F_PUB, storage_key: params[6], is_public: params[7] }] };
      if (sql.includes('FROM organization_members')) return { rows: params[0] === 'u-owner' ? [{ role: 'MEMBER' }] : [] };
      if (sql.includes('is_superadmin')) return { rows: [{ is_superadmin: false }] };
      return { rows: [] };
    };
    const appAs = (user: any) => {
      const app = new Hono<any>();
      app.use('*', async (c, next) => { c.set('user', user); c.set('orgId', ORG); await next(); });
      app.get('/files/:file_id', StorageController.getPrivateFile);
      app.post('/upload', StorageController.upload);
      return app;
    };
    const owner = { userId: 'u-owner', orgId: ORG };
    calls.length = 0;

    const denied = await appAs({ userId: 'u-stranger', orgId: ORG }).request(`/files/${F_PRIV}`, { redirect: 'manual' });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get('location'), null, 'no redirect on a denied read');
    assert.ok(!(await denied.text()).includes('X-Amz-Signature'), 'no presigned URL on a denied read');
    const missing = await appAs(owner).request('/files/33333333-3333-4333-8333-333333333333');
    assert.equal(missing.status, 404);
    assert.equal(calls.length, 0, 'no R2 call on denied or missing reads');
    console.log('[PASS] denied read: 403/404 and no presigned URL');

    const ok = await appAs(owner).request(`/files/${F_PRIV}`, { redirect: 'manual' });
    assert.equal(ok.status, 302);
    const loc = new URL(ok.headers.get('location') || '');
    assert.equal(loc.host, 'r2.fixture.invalid');
    assert.equal(loc.pathname, '/fixture-private/private/org1/r.pdf', 'signed for the private bucket');
    assert.ok(Number(loc.searchParams.get('X-Amz-Expires')) <= 300);
    assert.equal(loc.searchParams.get('response-content-type'), 'application/pdf');
    assert.equal(loc.searchParams.get('response-content-disposition'), 'inline; filename="report%20card.pdf"');
    assert.match(ok.headers.get('cache-control') || '', /no-store/);
    assert.equal(calls.length, 0, 'the API never fetches the bytes from R2 (no proxy)');
    console.log('[PASS] owner read is a 302 to a presigned private-bucket URL, bytes not proxied');

    const json = await appAs(owner).request(`/files/${F_PRIV}?redirect=0`);
    assert.equal(json.status, 200);
    const body: any = await json.json();
    assert.ok(body.data.url.includes('/fixture-private/private/org1/r.pdf?'));
    assert.ok(Date.parse(body.data.expires_at) - Date.now() <= 300_000 + 1000);
    console.log('[PASS] ?redirect=0 returns {url, expires_at}');

    // 5. public link comes from the public base URL; private keys never get one.
    assert.equal(adapter.getPublicUrl('public/org1/logo.png'), 'https://files.fixture.invalid/public/org1/logo.png');
    assert.equal(adapter.getPublicUrl('private/org1/r.pdf'), null);
    assert.equal(adapter.getPublicUrl('other/x'), null);
    const pubRead = await appAs(owner).request(`/files/${F_PUB}`, { redirect: 'manual' });
    assert.equal(pubRead.status, 302);
    assert.equal(pubRead.headers.get('location'), 'https://files.fixture.invalid/public/org1/logo.png');
    console.log('[PASS] public link from the public base URL, never for private keys');

    // 5b. no distinct public bucket: no public link, so no dead URL into the private bucket.
    env.R2_PUBLIC_BUCKET = '';
    assert.equal(adapter.getPublicUrl('public/org1/logo.png'), null);
    env.R2_PUBLIC_BUCKET = env.R2_BUCKET;
    assert.equal(adapter.getPublicUrl('public/org1/logo.png'), null);
    env.R2_PUBLIC_BUCKET = 'fixture-public';
    console.log('[PASS] no public URL without a distinct public bucket');

    // 5c. is_public row with a public/ key but no public bucket: 503, not 500, no internal detail.
    env.R2_PUBLIC_BUCKET = '';
    const noPub = await appAs(owner).request(`/files/${F_PUB}`, { redirect: 'manual' });
    assert.equal(noPub.status, 503);
    assert.equal(noPub.headers.get('location'), null);
    const noPubText = await noPub.text();
    assert.equal(JSON.parse(noPubText).error.code, 'PUBLIC_STORAGE_UNAVAILABLE');
    assert.ok(!/fixture|R2_|Error/.test(noPubText), 'no internal detail in the 503 body');
    env.R2_PUBLIC_BUCKET = 'fixture-public';
    console.log('[PASS] public row without a public bucket reads as 503, not 500');

    // 6. public upload without a public bucket: clear 503, nothing stored.
    env.R2_PUBLIC_BUCKET = '';
    const form = new FormData();
    form.set('file', new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])], 'a.png'));
    form.set('isPublic', 'true');
    calls.length = 0;
    const up = await appAs(owner).request('/upload', { method: 'POST', body: form });
    assert.equal(up.status, 503);
    assert.equal(((await up.json()) as any).error.code, 'PUBLIC_STORAGE_UNAVAILABLE');
    assert.equal(calls.length, 0);
    console.log('[PASS] public upload without a public bucket is refused (503)');
  } finally {
    globalThis.fetch = realFetch;
    setStorageAdapter(null);
  }
}

main().then(() => process.exit(0)).catch((error) => { console.error('[FAIL]', error); process.exit(1); });
