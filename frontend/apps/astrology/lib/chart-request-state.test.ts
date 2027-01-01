import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ApiEnvelope, BirthInput } from './types';
import {
  chartSvgRequestKey, createLatestCalculation, loadChartSvgResult,
  type CalculationState, type SvgResult,
} from './chart-request-state.ts';

const messages = { failed: 'calculation failed', unavailable: 'network error' };

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('a replacement calculation clears the previous input/data before settling a failure', async () => {
  const run = createLatestCalculation<string, string>();
  const states: CalculationState<string, string>[] = [];
  const publish = (state: CalculationState<string, string>) => states.push(state);
  await run('birth A', async () => ({ success: true, data: 'chart A' }), publish, messages);
  assert.deepEqual(states.at(-1), { status: 'success', input: 'birth A', data: 'chart A' });
  const response = deferred<ApiEnvelope<string>>();
  const request = run('birth B', () => response.promise, publish, messages);
  assert.deepEqual(states.at(-1), { status: 'loading' });
  response.resolve({ success: false, error: { code: 'failed', message: 'B failed' } });
  await request;
  assert.deepEqual(states.at(-1), { status: 'error', message: 'B failed' });
});

test('an older success and older rejected request cannot overwrite a newer result', async () => {
  const run = createLatestCalculation<string, string>();
  const states: CalculationState<string, string>[] = [];
  const publish = (state: CalculationState<string, string>) => states.push(state);
  const old1 = deferred<ApiEnvelope<string>>();
  const old2 = deferred<ApiEnvelope<string>>();
  const first = run('birth A', () => old1.promise, publish, messages);
  const second = run('birth B', () => old2.promise, publish, messages);
  await run('birth C', async () => ({ success: true, data: 'chart C' }), publish, messages);
  const count = states.length;
  old1.resolve({ success: true, data: 'stale A' });
  old2.reject(new Error('stale B'));
  await Promise.all([first, second]);
  assert.equal(states.length, count);
  assert.deepEqual(states.at(-1), { status: 'success', input: 'birth C', data: 'chart C' });
});

test('an unsuccessful envelope and a thrown calculation both settle without stale data', async () => {
  const run = createLatestCalculation<string, string>();
  const states: CalculationState<string, string>[] = [];
  const publish = (state: CalculationState<string, string>) => states.push(state);
  await run('birth A', async () => ({ success: false }), publish, messages);
  assert.deepEqual(states.at(-1), { status: 'error', message: 'calculation failed' });
  await run('birth B', async () => { throw new Error('private transport detail'); }, publish, messages);
  assert.deepEqual(states.at(-1), { status: 'error', message: 'network error' });
});

const birth: BirthInput = {
  year: 2000, month: 1, day: 2, hour: 3, minute: 4,
  latitude: 23, longitude: 77, timezoneOffset: 5.5,
  ayanamsa: 'LAHIRI', observerType: 'geocentric',
};

test('SVG error settles and explicit same-input retry has a new key and can succeed', async () => {
  const key = chartSvgRequestKey(birth, 'north', 'D9', 0);
  assert.equal(key, chartSvgRequestKey({ ...birth }, 'north', 'D9', 0));
  assert.notEqual(key, chartSvgRequestKey(birth, 'north', 'D9', 1));
  assert.notEqual(key, chartSvgRequestKey({ ...birth, observerType: 'topocentric' }, 'north', 'D9', 0));
  assert.equal(chartSvgRequestKey(null, 'north', 'D9', 0), '');
  const results: SvgResult[] = [];
  const publish = (result: SvgResult) => results.push(result);
  await loadChartSvgResult(key, async () => ({ ok: false, svg: '', status: 401 }), () => true, publish);
  assert.equal(results.at(-1)?.key, key);
  assert.match(results.at(-1)?.error || '', /लॉगिन/);
  const retryKey = chartSvgRequestKey(birth, 'north', 'D9', 1);
  await loadChartSvgResult(retryKey, async () => ({ ok: true, svg: '<svg/>', status: 200 }), () => true, publish);
  assert.deepEqual(results.at(-1), { key: retryKey, svg: '<svg/>', error: '' });
});

test('late SVG completion is ignored, malformed data or rejection settles current error safely', async () => {
  const results: SvgResult[] = [];
  const publish = (result: SvgResult) => results.push(result);
  const pending = deferred<{ ok: boolean; svg: string; status: number }>();
  let active = true;
  const first = loadChartSvgResult('old', () => pending.promise, () => active, publish);
  active = false;
  pending.resolve({ ok: true, svg: '<svg/>', status: 200 });
  await first;
  assert.equal(results.length, 0);
  await loadChartSvgResult('bad', async () => ({ ok: true, svg: '<html/>', status: 200 }), () => true, publish);
  assert.equal(results.at(-1)?.svg, '');
  assert.ok(results.at(-1)?.error);
  await loadChartSvgResult('rejected', async () => { throw new Error('transport detail'); }, () => true, publish);
  assert.equal(results.at(-1)?.key, 'rejected');
  assert.equal(results.at(-1)?.svg, '');
  assert.ok(results.at(-1)?.error);
  assert.doesNotMatch(results.at(-1)?.error || '', /transport detail/);
});
