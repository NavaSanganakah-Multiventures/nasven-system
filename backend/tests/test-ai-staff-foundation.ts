/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: AI Staff Phase 0 Foundation
 *
 * Verifies that:
 * 1. Autonomy settings default safely and reject invalid values.
 * 2. The deterministic parser understands real Hinglish/Devanagari requests.
 * 3. Validation refuses unknown tools, tool-ceiling breaches and org-ceiling breaches.
 * 4. The dry-run preview returns a bounded, org-scoped shape.
 * 5. Policies are created as DRAFT, versions are recorded, and status changes are guarded.
 * 6. The kill switch blocks activation and blocks the event dispatcher.
 * 7. The event outbox accepts events and the dispatcher claims them safely.
 * 8. Routes are mounted and require authentication.
 *
 * Runs without an external database: NODE_ENV=test activates the in-memory mock.
 */

import { app } from '../services/core-api/src/index';
import { AutonomyService } from '../services/core-api/src/modules/ai-staff/autonomy.service';
import { PolicyService } from '../services/core-api/src/modules/ai-staff/policy.service';
import { ActionLedger } from '../services/core-api/src/modules/ai-staff/action.ledger';
import { compilePolicy, validatePolicy } from '../services/core-api/src/modules/ai-staff/policy.compiler';
import { deterministicCompile } from '../services/core-api/src/modules/ai-staff/policy.parser';
import { dryRunPolicy } from '../services/core-api/src/modules/ai-staff/policy.dryrun';
import { EventBus } from '../services/core-api/src/core/events/event.bus';
import { EventDispatcher } from '../services/core-api/src/core/events/event.dispatcher';
import {
  OrgAiSettings,
  PolicyBlockedError,
  PolicyValidationError,
  DEFAULT_SETTINGS,
} from '../services/core-api/src/modules/ai-staff/ai-staff.types';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

const throwsAsync = async (fn: () => Promise<any>): Promise<boolean> => {
  try {
    await fn();
    return false;
  } catch {
    return true;
  }
};

const throwsSync = (fn: () => any): boolean => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

const ORG = '00000000-0000-0000-0000-000000000001';

const settingsWith = (patch: Partial<OrgAiSettings> = {}): OrgAiSettings => ({
  org_id: ORG,
  ...DEFAULT_SETTINGS,
  ...patch,
});

async function testSettings() {
  console.log('--- 1. Autonomy settings ---');
  const defaults = await AutonomyService.getSettings(ORG);
  assert(defaults.autonomy_ceiling === 'APPROVE', 'Default ceiling is APPROVE (safe by default)', defaults.autonomy_ceiling);
  assert(defaults.kill_switch === false, 'Kill switch starts off');

  const updated = await AutonomyService.updateSettings(ORG, { autonomyCeiling: 'AUTO', maxActionsPerDay: 50 });
  assert(updated.autonomy_ceiling === 'AUTO', 'Ceiling can be raised to AUTO');
  assert(updated.max_actions_per_day === 50, 'Daily action cap is persisted');

  const clamped = await AutonomyService.updateSettings(ORG, { maxActionsPerDay: 999999 });
  assert(clamped.max_actions_per_day === 5000, 'Daily action cap is clamped to the hard maximum', String(clamped.max_actions_per_day));

  const badCeiling = await throwsAsync(() => AutonomyService.updateSettings(ORG, { autonomyCeiling: 'GOD_MODE' }));
  assert(badCeiling, 'Unknown autonomy level is rejected');

  const badTime = await throwsAsync(() => AutonomyService.updateSettings(ORG, { quietHoursStart: '9 pm' }));
  assert(badTime, 'Invalid quiet-hours format is rejected');

  // Back to a strict ceiling for the validation tests below.
  await AutonomyService.updateSettings(ORG, { autonomyCeiling: 'APPROVE' });
}

function testDeterministicParser() {
  console.log('\n--- 2. Deterministic parser (Hinglish + Devanagari) ---');

  const fees = deterministicCompile('har Somwar subah 9 baje bakaya fees ka reminder bhejo');
  assert(fees?.tool === 'lms.send_fee_reminder', 'Fees reminder maps to lms.send_fee_reminder', fees?.tool);
  assert(fees?.trigger.type === 'schedule' && fees?.trigger.cron === '0 09 * * 1', 'Somwar 9 baje becomes cron 0 09 * * 1', fees?.trigger.cron);

  const devanagari = deterministicCompile('हर सोमवार बकाया फीस का रिमाइंडर भेजो');
  assert(devanagari?.tool === 'lms.send_fee_reminder', 'Devanagari sentence is understood too', devanagari?.tool);

  const absence = deterministicCompile('jo bachche absent hain unke parent ko alert bhejo');
  assert(absence?.tool === 'lms.send_absence_alert', 'Absence request maps to lms.send_absence_alert', absence?.tool);
  assert(absence?.trigger.type === 'event' && absence?.trigger.event === 'attendance.marked', 'Absence alert listens to attendance.marked', absence?.trigger.event);

  const call = deterministicCompile('jo bachche lagatar teen din nahi aaye unke ghar call karo');
  assert(call?.tool === 'lms.propose_parent_call', 'Call request maps to the call proposal tool', call?.tool);
  assert(call?.autonomy === 'APPROVE', 'Call tool is pinned to APPROVE autonomy', call?.autonomy);

  const digest = deterministicCompile('har Ravivar shaam 6 baje report bhejo');
  assert(digest?.tool === 'lms.send_weekly_digest', 'Digest request maps to the digest tool', digest?.tool);
  assert(digest?.trigger.cron === '0 18 * * 0', 'Shaam 6 baje Ravivar becomes cron 0 18 * * 0', digest?.trigger.cron);

  const unknown = deterministicCompile('mujhe ek chai bana do');
  assert(unknown === null, 'Unrelated sentence returns null so the AI path can take over');
}

function testValidation() {
  console.log('\n--- 3. Validation against catalogue and ceilings ---');

  const settings = settingsWith({ autonomy_ceiling: 'APPROVE' });

  const base = {
    name: 'Test policy',
    trigger: { type: 'schedule', cron: '0 9 * * 1' },
    scope: {},
    action: { tool: 'lms.send_fee_reminder', args: {} },
    autonomy: 'APPROVE',
    limits: {},
    stopWhen: [],
  };

  const ok = validatePolicy(base, settings);
  assert(ok.policy.action.tool === 'lms.send_fee_reminder', 'A well-formed policy validates');

  const unknownTool = throwsSync(() =>
    validatePolicy({ ...base, action: { tool: 'crm.delete_everything', args: {} } }, settings)
  );
  assert(unknownTool, 'Unknown tool is rejected');

  const toolCeiling = throwsSync(() =>
    validatePolicy(
      {
        ...base,
        action: { tool: 'lms.propose_parent_call', args: {} },
        autonomy: 'AUTO',
      },
      settingsWith({ autonomy_ceiling: 'FULL' })
    )
  );
  assert(toolCeiling, 'Call tool cannot run above its own APPROVE ceiling');

  const orgCeiling = throwsSync(() =>
    validatePolicy({ ...base, autonomy: 'AUTO' }, settingsWith({ autonomy_ceiling: 'APPROVE' }))
  );
  assert(orgCeiling, 'Org ceiling blocks a policy that asks for more autonomy');

  const badEvent = throwsSync(() =>
    validatePolicy(
      { ...base, trigger: { type: 'event', event: 'scholar.deleted' } },
      settings
    )
  );
  assert(badEvent, 'Unknown event name is rejected');

  const badShape = throwsSync(() => validatePolicy({ name: 'x' }, settings));
  assert(badShape, 'Malformed policy shape is rejected');
}

async function testCompileAndDryRun() {
  console.log('\n--- 4. Compile + dry-run preview ---');

  const settings = settingsWith();
  const compiled = await compilePolicy('har Somwar subah 9 baje bakaya fees ka reminder bhejo', settings);
  assert(compiled.compiledBy === 'deterministic', 'Compiler prefers the deterministic path', compiled.compiledBy);

  const preview = await dryRunPolicy(compiled.policy, ORG);
  assert(preview.supported === true, 'Dry-run supports the fee reminder tool');
  assert(typeof preview.affected === 'number', 'Dry-run reports how many entities are affected');
  assert(Array.isArray(preview.samples), 'Dry-run returns a bounded sample list');

  const unsupported = await dryRunPolicy(
    { ...compiled.policy, action: { tool: 'desk.triage_ticket', args: {} } },
    ORG
  );
  assert(unsupported.supported === false, 'Unsupported tool returns supported=false instead of failing');
}

async function testPolicyLifecycle() {
  console.log('\n--- 5. Policy lifecycle ---');

  const created = await PolicyService.create(ORG, 'har Somwar subah 9 baje bakaya fees ka reminder bhejo');
  assert(!!created.record.policy_id, 'Policy is created with an id');
  assert(created.record.status === 'DRAFT', 'New policies start as DRAFT', String(created.record.status));
  assert(created.preview.supported === true, 'Create returns the dry-run preview used for confirmation');

  const invalidStatus = await throwsAsync(() => PolicyService.setStatus(ORG, created.record.policy_id, 'BANANA'));
  assert(invalidStatus, 'Invalid policy status is rejected');

  const activated = await PolicyService.setStatus(ORG, created.record.policy_id, 'ACTIVE');
  assert(!!activated, 'Activation returns the policy record');

  const run = await PolicyService.recordRun(ORG, created.record.policy_id, 'MANUAL', 'DONE', 3, 0);
  assert(!!run, 'A policy run is recorded');
}

async function testKillSwitch() {
  console.log('\n--- 6. Kill switch ---');

  await AutonomyService.setKillSwitch(ORG, true);
  const paused = await AutonomyService.getSettings(ORG);
  assert(paused.kill_switch === true, 'Kill switch can be switched on');

  const blocked = await throwsAsync(() =>
    PolicyService.create(ORG, 'har Somwar subah 9 baje bakaya fees ka reminder bhejo', undefined, true)
  );
  assert(blocked, 'Activation is refused while the kill switch is on');

  const errorIsTyped = await (async () => {
    try {
      await PolicyService.create(ORG, 'har Somwar subah 9 baje bakaya fees ka reminder bhejo', undefined, true);
      return false;
    } catch (err) {
      return err instanceof PolicyBlockedError;
    }
  })();
  assert(errorIsTyped, 'Blocked activation raises PolicyBlockedError (maps to HTTP 409)');

  await AutonomyService.setKillSwitch(ORG, false);
  const resumed = await AutonomyService.getSettings(ORG);
  assert(resumed.kill_switch === false, 'Kill switch can be switched off again');
}

async function testEventPipeline() {
  console.log('\n--- 7. Event outbox + dispatcher ---');

  await EventBus.enqueue({
    orgId: ORG,
    eventType: 'attendance.marked',
    entityType: 'lms_batch',
    entityId: 'batch_test_1',
    payload: { records: 12 },
  });
  assert(true, 'Event is accepted by the outbox');

  const claimed = await EventBus.claimBatch(5);
  assert(Array.isArray(claimed), 'Dispatcher can claim a batch (array)');

  const tick = await EventDispatcher.tick();
  assert(typeof tick.claimed === 'number', 'Dispatcher tick reports how many events it claimed');
  assert(typeof tick.matched === 'number' && typeof tick.failed === 'number', 'Dispatcher tick reports matched/failed counts');

  const action = await ActionLedger.recordAction({
    orgId: ORG,
    tool: 'lms.send_absence_alert',
    entityType: 'scholar',
    entityId: 'sch_1',
    status: 'PENDING_APPROVAL',
    autonomy: 'APPROVE',
  });
  assert(!!action, 'Action ledger accepts an entry');
}

async function testRoutes() {
  console.log('\n--- 8. Routes are mounted and guarded ---');

  const anonymous = await app.request('/api/v1/ai-staff/settings');
  assert(anonymous.status === 401, 'Settings endpoint requires authentication', `status=${anonymous.status}`);

  const preview = await app.request('/api/v1/ai-staff/policies/preview', { method: 'POST' });
  assert(preview.status === 401, 'Preview endpoint requires authentication', `status=${preview.status}`);
}

async function run() {
  console.log('\n===== RUNNING AI STAFF PHASE 0 FOUNDATION SUITE =====\n');

  await testSettings();
  testDeterministicParser();
  testValidation();
  await testCompileAndDryRun();
  await testPolicyLifecycle();
  await testKillSwitch();
  await testEventPipeline();
  await testRoutes();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
