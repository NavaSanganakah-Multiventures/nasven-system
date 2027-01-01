import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { env } from '../services/core-api/src/core/config/env';
import { db } from '../services/core-api/src/core/db/pool';
import { migrator } from '../services/core-api/src/core/db/migrator';
import { SystemController } from '../services/core-api/src/modules/system/system.controller';

function context(secret?: string): Context {
  return {
    req: { header: (name: string) => name === 'X-Migration-Secret' ? secret : undefined },
    get: () => undefined,
    json: (body: unknown, status = 200) => Response.json(body, { status }),
  } as unknown as Context;
}

export async function checkRequestMigrationBoundary() {
  const saved = { platform: env.PLATFORM, service: process.env.K_SERVICE, secret: process.env.MIGRATION_ADMIN_SECRET,
    query: db.query, files: migrator.getMigrationFiles, apply: migrator.applyPending };
  const queries: string[] = [];
  let failQuery = false;
  let manifest = true;
  let applies = 0;
  try {
    process.env.MIGRATION_ADMIN_SECRET = randomBytes(32).toString('hex');
    const valid = context(process.env.MIGRATION_ADMIN_SECRET);
    migrator.getMigrationFiles = () => manifest ? [{ version: 'test', name: 'fixture', fullPath: 'unused' }] : [];
    db.query = (async (sql: string) => {
      queries.push(sql.trim());
      if (failQuery) throw new Error('synthetic DB unavailable');
      return { rows: [{ version: 'test', name: 'fixture', execution_time_ms: 2, applied_at: 'fixture' }], rowCount: 1 };
    }) as typeof db.query;
    migrator.applyPending = async () => { applies++; return { appliedCount: 0, appliedMigrations: [] }; };

    delete process.env.K_SERVICE;
    env.PLATFORM = 'cloud-run';
    const status = await SystemController.getMigrationStatus(context());
    assert.equal(status.status, 200);
    assert.equal((await status.json()).data.appliedCount, 1);
    assert.equal(queries.length, 1);
    assert.match(queries[0], /^SELECT version, name/);
    failQuery = true;
    assert.equal((await SystemController.getMigrationStatus(context())).status, 500);
    failQuery = false;
    manifest = false;
    const prior = queries.length;
    assert.equal((await SystemController.getMigrationStatus(context())).status, 500);
    assert.equal(queries.length, prior);
    manifest = true;

    assert.equal((await SystemController.applyMigrations(context())).status, 403);
    const rejected = await SystemController.applyMigrations(valid);
    assert.equal(rejected.status, 500);
    assert.equal((await rejected.json()).error.code, 'MIGRATION_EXECUTION_FAILED');
    assert.equal(applies, 0);

    env.PLATFORM = 'vps';
    process.env.K_SERVICE = 'fixture-managed';
    assert.equal((await SystemController.applyMigrations(valid)).status, 500);
    assert.equal(applies, 0);
    delete process.env.K_SERVICE;
    queries.length = 0;
    assert.equal((await SystemController.getMigrationStatus(context())).status, 200);
    assert.match(queries[0], /^CREATE TABLE IF NOT EXISTS/);
    assert.equal((await SystemController.applyMigrations(valid)).status, 200);
    assert.equal(applies, 1);
    console.log('[PASS] Managed HTTP migration boundary: SELECT-only status, failed status truthful, no schema apply, VPS compatibility');
  } finally {
    env.PLATFORM = saved.platform;
    db.query = saved.query;
    migrator.getMigrationFiles = saved.files;
    migrator.applyPending = saved.apply;
    if (saved.service === undefined) delete process.env.K_SERVICE;
    else process.env.K_SERVICE = saved.service;
    if (saved.secret === undefined) delete process.env.MIGRATION_ADMIN_SECRET;
    else process.env.MIGRATION_ADMIN_SECRET = saved.secret;
  }
}
