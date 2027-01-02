import assert from 'node:assert/strict';
import { env } from '../services/core-api/src/core/config/env';
import { getSchedulerAdapter, setSchedulerAdapter } from '../services/core-api/src/core/adapters/scheduler';

export async function checkModes() {
  const original = { runtime: env.RUNTIME, platform: env.PLATFORM, interval: env.EVENT_DISPATCH_INTERVAL_MS };
  try {
    env.EVENT_DISPATCH_INTERVAL_MS = 1000;
    const scenarios = [
      { runtime: 'node-vps', platform: 'cloud-run', external: true },
      { runtime: 'workers', platform: 'vps', external: true },
      { runtime: 'node-vps', platform: 'vps', external: false },
    ] as const;
    for (const scenario of scenarios) {
      env.RUNTIME = scenario.runtime;
      env.PLATFORM = scenario.platform;
      setSchedulerAdapter(null);
      const adapter = getSchedulerAdapter();
      let ticks = 0;
      try {
        assert.equal(adapter.externallyDriven, scenario.external, scenario.platform + '/' + scenario.runtime);
        adapter.start(async () => { ticks++; });
        await new Promise(resolve => setTimeout(resolve, 1250));
        if (scenario.external) assert.equal(ticks, 0, 'No in-process work on request-based/externally driven runtime');
        else assert.ok(ticks >= 1, 'Existing VPS interval still runs');
      } finally {
        adapter.stop();
      }
      console.log('[PASS] scheduler mode ' + scenario.platform + '/' + scenario.runtime);
    }
  } finally {
    setSchedulerAdapter(null);
    env.RUNTIME = original.runtime;
    env.PLATFORM = original.platform;
    env.EVENT_DISPATCH_INTERVAL_MS = original.interval;
  }
}

/** IN_PROCESS_SCHEDULER switch: exactly one writer. Cloud Run never runs a timer; VPS default still does. */
export async function checkInProcessSwitch() {
  const keys = ['IN_PROCESS_SCHEDULER', 'K_SERVICE', 'CLOUD_RUN_JOB'] as const;
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const original = { runtime: env.RUNTIME, platform: env.PLATFORM, interval: env.EVENT_DISPATCH_INTERVAL_MS };
  const cases: Array<{ name: string; platform: 'vps' | 'cloud-run'; vars: Record<string, string>; timer: boolean }> = [
    { name: 'cloud-run default', platform: 'cloud-run', vars: {}, timer: false },
    { name: 'K_SERVICE without PLATFORM', platform: 'vps', vars: { K_SERVICE: 'core' }, timer: false },
    { name: 'cloud-run ignores on', platform: 'cloud-run', vars: { IN_PROCESS_SCHEDULER: 'on' }, timer: false },
    { name: 'vps default', platform: 'vps', vars: {}, timer: true },
    { name: 'vps empty value counts as absent (on)', platform: 'vps', vars: { IN_PROCESS_SCHEDULER: '' }, timer: true },
    { name: 'vps whitespace value counts as absent (on)', platform: 'vps', vars: { IN_PROCESS_SCHEDULER: '   ' }, timer: true },
    { name: 'vps off with case and spaces', platform: 'vps', vars: { IN_PROCESS_SCHEDULER: ' OFF ' }, timer: false },
    { name: 'vps on', platform: 'vps', vars: { IN_PROCESS_SCHEDULER: 'on' }, timer: true },
    { name: 'vps off', platform: 'vps', vars: { IN_PROCESS_SCHEDULER: 'off' }, timer: false },
    { name: 'vps unknown value fails closed', platform: 'vps', vars: { IN_PROCESS_SCHEDULER: 'maybe' }, timer: false },
  ];
  try {
    env.RUNTIME = 'node-vps';
    env.EVENT_DISPATCH_INTERVAL_MS = 1000;
    for (const c of cases) {
      for (const k of keys) delete process.env[k];
      Object.assign(process.env, c.vars);
      env.PLATFORM = c.platform;
      setSchedulerAdapter(null);
      const adapter = getSchedulerAdapter();
      let ticks = 0;
      try {
        adapter.start(async () => { ticks++; });
        await new Promise((resolve) => setTimeout(resolve, 1250));
        assert.equal(ticks >= 1, c.timer, c.name + ' ticks=' + ticks);
        assert.equal(adapter.externallyDriven, !c.timer, c.name + ' externallyDriven');
      } finally {
        adapter.stop();
      }
      console.log('[PASS] in-process scheduler switch: ' + c.name);
    }
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    setSchedulerAdapter(null);
    env.RUNTIME = original.runtime;
    env.PLATFORM = original.platform;
    env.EVENT_DISPATCH_INTERVAL_MS = original.interval;
  }
}
