/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: private vault files are owner / OWNER / ADMIN / DB-superadmin only;
 * same-org ordinary members and other orgs are refused; the public route never
 * opens a private record.
 *
 * Run: npx tsx backend/tests/test-storage-private-access.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const vault = fs.mkdtempSync(path.join(os.tmpdir(), 'nasven-vault-'));
process.env.STORAGE_LOCAL_PATH = vault;
process.env.LOCAL_STORAGE_PATH = vault;

async function main() {
  const { Hono } = await import('hono');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { StorageController } = await import('../services/core-api/src/modules/storage/storage.controller.ts');
  const { storageAdapter } = await import('../services/core-api/src/core/adapters/storage.adapter.ts');

  const ORG_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const ORG_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const FILE = '11111111-1111-4111-8111-111111111111';
  const LEGACY = '22222222-2222-4222-8222-222222222222';
  const owner = { userId: 'u-owner', orgId: ORG_A, role: 'MEMBER' };
  const record: Record<string, any> = {
    [FILE]: { id: FILE, org_id: ORG_A, uploaded_by: 'u-owner', is_public: false, storage_key: 'private/report.pdf', mime_type: 'application/pdf', file_name: 'report.pdf' },
    [LEGACY]: { id: LEGACY, org_id: ORG_A, uploaded_by: null, is_public: false, storage_key: 'private/report.pdf', mime_type: 'application/pdf', file_name: 'old.pdf' },
  };
  const deleted: string[] = [];
  const dbSuper = new Set<string>(['u-super']);
  const origQuery = db.query.bind(db);
  (db as any).query = async (sql: string, params: any[] = []) => {
    if (sql.includes('FROM media_files')) return { rows: record[params[0]] ? [record[params[0]]] : [] };
    if (sql.startsWith('DELETE FROM media_files')) { deleted.push(params[0]); return { rows: [] }; }
    if (sql.includes('is_superadmin')) return { rows: [{ is_superadmin: dbSuper.has(params[0]) }] };
    return { rows: [] };
  };
  (storageAdapter as any).getFile = async () => Buffer.from('%PDF-private');
  (storageAdapter as any).deleteFile = async () => undefined;

  function appAs(user: any) {
    const app = new Hono<any>();
    app.use('*', async (c, next) => { c.set('user', user); await next(); });
    app.get('/files/:file_id', StorageController.getPrivateFile);
    app.delete('/files/:file_id', StorageController.deleteFile);
    app.get('/public/:file_id', StorageController.getPublicFile);
    return app;
  }
  const get = (u: any, id = FILE) => appAs(u).request(`/files/${id}`);
  const del = (u: any, id = FILE) => appAs(u).request(`/files/${id}`, { method: 'DELETE' });

  try {
    assert.equal((await get(owner)).status, 200, 'owner downloads');
    assert.equal((await del(owner)).status, 200, 'owner deletes');
    console.log('[PASS] owner can download and delete');

    const peer = { userId: 'u-peer', orgId: ORG_A, role: 'MEMBER' };
    assert.equal((await get(peer)).status, 403, 'same-org member cannot download');
    assert.equal((await del(peer)).status, 403, 'same-org member cannot delete');
    console.log('[PASS] same-org ordinary member refused');

    const other = { userId: 'u-other', orgId: ORG_B, role: 'OWNER' };
    assert.equal((await get(other)).status, 403, 'other org cannot download even as OWNER');
    assert.equal((await del(other)).status, 403, 'other org cannot delete');
    console.log('[PASS] other organization refused');

    assert.equal((await get({ userId: 'u-admin', orgId: ORG_A, role: 'ADMIN' })).status, 200, 'ADMIN downloads');
    assert.equal((await get({ userId: 'u-own2', orgId: ORG_A, role: 'OWNER' })).status, 200, 'OWNER downloads');
    console.log('[PASS] org OWNER/ADMIN allowed');

    assert.equal((await get({ userId: 'u-super', orgId: ORG_B, isSuperAdmin: true })).status, 200, 'DB superadmin downloads');
    assert.equal((await get({ userId: 'u-fake', orgId: ORG_B, isSuperAdmin: true })).status, 403, 'JWT-only superadmin claim refused');
    console.log('[PASS] superadmin needs DB verification');

    assert.equal((await get(owner, LEGACY)).status, 403, 'record without uploaded_by is not org-wide');
    assert.equal((await get(peer, LEGACY)).status, 403);
    assert.equal((await get({ userId: 'u-admin', orgId: ORG_A, role: 'ADMIN' }, LEGACY)).status, 200, 'ADMIN reaches legacy record');
    console.log('[PASS] legacy record without owner is not org-wide');

    const pub = await appAs(null).request(`/public/${FILE}`);
    assert.equal(pub.status, 403, 'public route refuses private record');
    assert.ok(!(await pub.text()).includes('%PDF'), 'no bytes leaked');
    console.log('[PASS] public route does not open private record');
  } finally {
    (db as any).query = origQuery;
    fs.rmSync(vault, { recursive: true, force: true });
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
