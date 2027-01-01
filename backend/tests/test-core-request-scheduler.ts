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
