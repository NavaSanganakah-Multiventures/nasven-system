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
  // Records with an org but no usable `org_id` for the policy.
  const NOORG = '33333333-3333-4333-8333-333333333333';
  record[NOORG] = { id: NOORG, org_id: null, uploaded_by: 'u-owner', is_public: false, storage_key: 'private/report.pdf', mime_type: 'application/pdf', file_name: 'x.pdf' };
  const deleted: string[] = [];
  // DB truth for OWNER/ADMIN: `org|user` -> active role. JWT role alone is never enough.
  const members = new Map<string, string>([
    [`${ORG_A}|u-admin`, 'ADMIN'], [`${ORG_A}|u-own2`, 'OWNER'], [`${ORG_B}|u-other`, 'OWNER'],
    [`${ORG_A}|u-demoted`, 'MEMBER'], [`${ORG_A}|u-owner`, 'MEMBER'], [`${ORG_A}|u-peer`, 'MEMBER'],
  ]);
  const dbSuper = new Set<string>(['u-super']);
  const origQuery = db.query.bind(db);
  (db as any).query = async (sql: string, params: any[] = []) => {
    if (sql.includes('FROM media_files')) return { rows: record[params[0]] ? [record[params[0]]] : [] };
    if (sql.startsWith('DELETE FROM media_files')) { deleted.push(params[0]); return { rows: [] }; }
    if (sql.includes('FROM organization_members')) {
      const role = members.get(`${params[1]}|${params[0]}`);
      return { rows: role ? [{ role }] : [] };
    }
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

    // Membership is read from the DB, not the JWT: a multi-org uploader whose token
    // names another org still reaches their own report, while an uploader who was
    // removed from the record's org (or never belonged to it) does not.
    const multiOrgUploader = { userId: 'u-owner', orgId: ORG_B, role: 'MEMBER' };
    assert.equal((await get(multiOrgUploader)).status, 200, 'token org is irrelevant for an active member');
    const GHOST = '44444444-4444-4444-8444-444444444444';
    record[GHOST] = { ...record[FILE], id: GHOST, uploaded_by: 'u-removed' };
    const removedUploader = { userId: 'u-removed', orgId: ORG_A, role: 'MEMBER' };
    assert.equal((await get(removedUploader, GHOST)).status, 403, 'removed uploader cannot download');
    assert.equal((await del(removedUploader, GHOST)).status, 403, 'removed uploader cannot delete');
    console.log('[PASS] membership is DB-verified; removed uploader refused');

    // Both sides undefined must never compare equal (undefined === undefined).
    record[FILE] = { ...record[FILE], org_id: undefined };
    assert.equal((await get({ userId: 'u-owner', role: 'MEMBER' })).status, 403, 'undefined orgId on both sides refused');
    assert.equal((await get({ userId: 'u-admin', role: 'ADMIN' })).status, 403, 'undefined orgId on both sides refused for ADMIN');
    assert.equal((await del({ userId: 'u-owner', role: 'MEMBER' })).status, 403, 'undefined orgId on both sides cannot delete');
    console.log('[PASS] undefined orgId on both sides refused');
    record[FILE] = { ...record[FILE], org_id: ORG_A };

    // Record with null org_id: no org match for anyone except a DB superadmin.
    assert.equal((await get(owner, NOORG)).status, 403, 'null org_id refused for uploader');
    assert.equal((await get({ userId: 'u-admin', orgId: ORG_A, role: 'ADMIN' }, NOORG)).status, 403, 'null org_id refused for ADMIN');
    assert.equal((await get({ userId: 'u-x', orgId: null, role: 'ADMIN' }, NOORG)).status, 403, 'null on both sides refused');
    assert.equal((await del(owner, NOORG)).status, 403, 'null org_id cannot delete');
    assert.equal((await get({ userId: 'u-super', orgId: ORG_A, isSuperAdmin: true }, NOORG)).status, 200, 'DB superadmin still reaches it');
    console.log('[PASS] record with null org_id refused');

    // JWT says ADMIN/OWNER but the DB says demoted or removed: refused.
    assert.equal((await get({ userId: 'u-demoted', orgId: ORG_A, role: 'ADMIN' })).status, 403, 'demoted ADMIN cannot download');
    assert.equal((await del({ userId: 'u-demoted', orgId: ORG_A, role: 'OWNER' })).status, 403, 'demoted OWNER cannot delete');
    assert.equal((await get({ userId: 'u-gone', orgId: ORG_A, role: 'OWNER' })).status, 403, 'removed OWNER cannot download');
    console.log('[PASS] stale JWT OWNER/ADMIN role is re-verified against organization_members');

    // A DB failure during role verification fails closed.
    const prevQuery = (db as any).query;
    (db as any).query = async (sql: string, params: any[] = []) => {
      if (sql.includes('FROM organization_members')) throw new Error('db down');
      return prevQuery(sql, params);
    };
    assert.equal((await get({ userId: 'u-admin', orgId: ORG_A, role: 'ADMIN' })).status, 403, 'DB error fails closed');
    (db as any).query = prevQuery;
    console.log('[PASS] role verification fails closed on DB error');

    // file_id must be a UUID; invalid ids never reach the DB.
    let touched = false;
    const q2 = (db as any).query;
    (db as any).query = async (sql: string, params: any[] = []) => { if (sql.includes('FROM media_files')) touched = true; return q2(sql, params); };
    for (const bad of ['not-a-uuid', '1', "x'%20OR%201=1"]) {
      const r1 = await get(owner, bad);
      const r2 = await del(owner, bad);
      assert.equal(r1.status, 404, `bad id ${bad} on GET`);
      assert.equal(r2.status, 404, `bad id ${bad} on DELETE`);
      assert.ok(!JSON.stringify(await r1.json()).match(/uuid|sql|syntax/i), 'generic body');
    }
    assert.equal(touched, false, 'no media_files query for invalid ids');
    (db as any).query = q2;
    console.log('[PASS] non-UUID file id rejected before any DB query');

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
