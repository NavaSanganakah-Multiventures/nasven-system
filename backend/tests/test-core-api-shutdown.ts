/** Offline lifecycle regression: injected operations only, no listeners or DB. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import {
  createGracefulShutdown,
  type ShutdownDependencies,
} from '../services/core-api/src/core/runtime/graceful-shutdown';

type Overrides = Partial<Pick<ShutdownDependencies, 'stopDispatcher' | 'closeHttp' | 'closeDb' | 'reportFailure'>>;

function fixture(overrides: Overrides = {}, timeoutMs = 1000) {
  const events: string[] = [];
  let resolveExit!: (code: 0 | 1) => void;
  const exited = new Promise<0 | 1>(resolve => { resolveExit = resolve; });
  const shutdown = createGracefulShutdown({
    stopDispatcher: (signal) => {
      events.push(`stop:${signal}`);
      overrides.stopDispatcher?.(signal);
    },
    closeHttp: (done) => {
      events.push('http');
      if (overrides.closeHttp) overrides.closeHttp(done);
      else done();
    },
    closeDb: () => {
      events.push('db');
      return overrides.closeDb ? overrides.closeDb() : Promise.resolve();
    },
    reportFailure: (reason, signal) => {
      events.push(`failure:${reason}:${signal}`);
      overrides.reportFailure?.(reason, signal);
    },
    exit: (code) => {
      events.push(`exit:${code}`);
      resolveExit(code);
    },
  }, timeoutMs);
  return { shutdown, exited, events };
}

const flush = () => new Promise<void>(resolve => setImmediate(resolve));
const rejectedFixture = new Error('synthetic connection details must never be logged');
const childMode = process.argv.find(value => value.startsWith('--watchdog-child='));

if (childMode) {
  // A pending Promise/callback with no active handles would exit naturally
  // unless the shutdown watchdog is referenced. Use a real child exit status.
  const shutdown = createGracefulShutdown({
    stopDispatcher: () => undefined,
    closeHttp: (done) => { if (childMode.endsWith('db')) done(); },
    closeDb: () => new Promise<void>(() => undefined),
    reportFailure: (reason) => console.error(reason),
    exit: (code) => process.exit(code),
  }, 30);
  shutdown('SIGTERM');
} else {
  test('Managed HTTP migration boundary isolates request instances from DDL', async () => {
    const { checkRequestMigrationBoundary } = await import('./test-core-request-migration-guard');
    await checkRequestMigrationBoundary();
  });

  test('successful shutdown drains in order, exits zero once and ignores repeated signals', async () => {
    let closeHttp!: (error?: Error) => void;
    const f = fixture({ closeHttp: done => { closeHttp = done; } });
    f.shutdown('SIGTERM');
    f.shutdown('SIGINT');
    assert.deepEqual(f.events, ['stop:SIGTERM', 'http']);
    closeHttp();
    closeHttp(rejectedFixture);
    assert.equal(await f.exited, 0);
    f.shutdown('SIGINT');
    assert.deepEqual(f.events, ['stop:SIGTERM', 'http', 'db', 'exit:0']);
  });

  test('HTTP close callback failure still drains DB and exits one with fixed category', async () => {
    const f = fixture({ closeHttp: done => done(rejectedFixture) });
    f.shutdown('SIGINT');
    assert.equal(await f.exited, 1);
    assert.deepEqual(f.events, ['stop:SIGINT', 'http', 'failure:http_close:SIGINT', 'db', 'exit:1']);
  });

  test('synchronous HTTP close throw still drains DB and exits one', async () => {
    const f = fixture({ closeHttp: () => { throw rejectedFixture; } });
    f.shutdown('SIGTERM');
    assert.equal(await f.exited, 1);
    assert.deepEqual(f.events, ['stop:SIGTERM', 'http', 'failure:http_close:SIGTERM', 'db', 'exit:1']);
  });

  test('asynchronous DB rejection exits one without exposing exception details', async () => {
    const f = fixture({ closeDb: async () => { throw rejectedFixture; } });
    f.shutdown('SIGTERM');
    assert.equal(await f.exited, 1);
    assert.deepEqual(f.events, ['stop:SIGTERM', 'http', 'db', 'failure:db_close:SIGTERM', 'exit:1']);
  });

  test('synchronous DB close throw is also a failed drain', async () => {
    const f = fixture({ closeDb: () => { throw rejectedFixture; } });
    f.shutdown('SIGTERM');
    assert.equal(await f.exited, 1);
    assert.deepEqual(f.events, ['stop:SIGTERM', 'http', 'db', 'failure:db_close:SIGTERM', 'exit:1']);
  });

  test('dispatcher stop failure and logging failure do not skip HTTP or DB cleanup', async () => {
    const f = fixture({
      stopDispatcher: () => { throw rejectedFixture; },
      reportFailure: () => { throw rejectedFixture; },
    });
    f.shutdown('SIGTERM');
    assert.equal(await f.exited, 1);
    assert.deepEqual(f.events, ['stop:SIGTERM', 'failure:dispatcher_stop:SIGTERM', 'http', 'db', 'exit:1']);
  });

  test('watchdog exits nonzero for a hung DB with no other process handles', () => {
    const child = spawnSync(process.execPath, ['--import', 'tsx', __filename, '--watchdog-child=db'], {
      encoding: 'utf8', timeout: 10000,
    });
    assert.ifError(child.error);
    assert.equal(child.status, 1, child.stderr);
    assert.match(child.stderr, /timeout/);
  });

  test('watchdog exits nonzero for a hung HTTP close with no other handles', () => {
    const child = spawnSync(process.execPath, ['--import', 'tsx', __filename, '--watchdog-child=http'], {
      encoding: 'utf8', timeout: 10000,
    });
    assert.ifError(child.error);
    assert.equal(child.status, 1, child.stderr);
    assert.match(child.stderr, /timeout/);
  });

  test('late DB completion and additional signals cannot cause a second exit after timeout', async () => {
    let closeDb!: () => void;
    const f = fixture({ closeDb: () => new Promise<void>(resolve => { closeDb = resolve; }) }, 20);
    f.shutdown('SIGTERM');
    assert.equal(await f.exited, 1);
    closeDb();
    f.shutdown('SIGINT');
    await flush();
    assert.deepEqual(f.events, ['stop:SIGTERM', 'http', 'db', 'failure:timeout:SIGTERM', 'exit:1']);
  });

  test('late HTTP close callback after timeout does not begin DB drain', async () => {
    let closeHttp!: () => void;
    const f = fixture({ closeHttp: done => { closeHttp = done; } }, 20);
    f.shutdown('SIGTERM');
    assert.equal(await f.exited, 1);
    closeHttp();
    await flush();
    assert.deepEqual(f.events, ['stop:SIGTERM', 'http', 'failure:timeout:SIGTERM', 'exit:1']);
  });
}
