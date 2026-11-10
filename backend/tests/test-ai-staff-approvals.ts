/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: AI Staff — Approval inbox (Phase 1, slice 1)
 *
 * Verifies that:
 * 1. Quiet hours are computed correctly, including windows that wrap midnight.
 * 2. Autonomy mapping is right: SUGGEST never executes, APPROVE always asks,
 *    AUTO/FULL execute but big amounts and approval-pinned tools still ask.
 * 3. A decided or expired approval can never be decided again.
 * 4. Approvals are created PENDING with a 48-hour deadline, listed per org and
 *    decided through the service (linked action moves to READY / SKIPPED).
 * 5. The executor refuses to run under the kill switch and no-ops when there is
 *    nothing to do.
 * 6. The new routes exist and require authentication.
 *
 * Runs without an external database: NODE_ENV=test activates the in-memory mock.
 */

import { app } from '../services/core-api/src/index';
import { AutonomyService } from '../services/core-api/src/modules/ai-staff/autonomy.service';
import { ApprovalService, assertDecidable } from '../services/core-api/src/modules/ai-staff/approval.service';
import { ActionLedger } from '../services/core-api/src/modules/ai-staff/action.ledger';
import {
  PolicyExecutor,
  isWithinQuietHours,
  resolveExecution,
} from '../services/core-api/src/modules/ai-staff/policy.executor';
import { isOutreachPolicy } from '../services/core-api/src/modules/ai-staff/policy.rules';
import { PolicyValidationError } from '../services/core-api/src/modules/ai-staff/ai-staff.types';
import { mayChangeCeiling, isRunnable } from '../services/core-api/src/modules/ai-staff/ai-staff.http';
import {
  minutesInTimezone,
  startOfLocalDayUtc,
} from '../services/core-api/src/core/time/org-clock';
import type { AgentPolicy } from '../services/core-api/src/modules/ai-staff/ai-staff.types';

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

const throwsSync = (fn: () => any): boolean => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

const ORG = '00000000-0000-0000-0000-0000000000a1';

const basePolicy = (over: Partial<AgentPolicy> = {}): AgentPolicy => ({
  name: 'Fees reminder',
  trigger: { type: 'schedule', cron: '0 9 * * 1' },
  scope: {},
  condition: { field: 'outstanding_amount', op: '>', value: 0 },
  action: { tool: 'lms.send_fee_reminder', args: { channel: ['whatsapp'] } },
  autonomy: 'APPROVE',
  limits: {},
  stopWhen: [],
  ...over,
});

function testQuietHours() {
  console.log('--- 1. Quiet hours (wrap-around aware) ---');
  const night = new Date('2026-11-09T22:30:00');
  const morning = new Date('2026-11-09T10:00:00');
  const earlyMorning = new Date('2026-11-09T07:30:00');

  assert(isWithinQuietHours(night, '21:00', '09:00', 'UTC'), '22:30 is inside 21:00-09:00');
  assert(isWithinQuietHours(earlyMorning, '21:00', '09:00', 'UTC'), '07:30 is inside 21:00-09:00');
  assert(!isWithinQuietHours(morning, '21:00', '09:00', 'UTC'), '10:00 is outside 21:00-09:00');
  assert(!isWithinQuietHours(morning, '09:00', '09:00', 'UTC'), 'An empty window never blocks');
  assert(isWithinQuietHours(morning, '09:00', '18:00', 'UTC'), '10:00 is inside a same-day window');

  // Review finding: the window must follow the organization's clock, not the server's UTC.
  const utcInstant = new Date('2026-11-09T16:30:00Z'); // 22:00 IST
  assert(
    isWithinQuietHours(utcInstant, '21:00', '09:00', 'Asia/Kolkata'),
    '16:30 UTC is 22:00 IST and therefore inside quiet hours'
  );
  assert(
    !isWithinQuietHours(utcInstant, '21:00', '09:00', 'UTC'),
    'The same instant is 16:30 UTC and outside quiet hours for a UTC org'
  );
  assert(minutesInTimezone(utcInstant, 'Asia/Kolkata') === 22 * 60, 'IST wall clock is computed correctly', String(minutesInTimezone(utcInstant, 'Asia/Kolkata')));
  assert(
    startOfLocalDayUtc(utcInstant, 'Asia/Kolkata').toISOString().startsWith('2026-11-08T18:30'),
    'Local midnight is converted back to the right UTC instant',
    startOfLocalDayUtc(utcInstant, 'Asia/Kolkata').toISOString()
  );
}

function testGuards() {
  console.log('\n--- 1b. Ceiling and run guards (Rule 14 §2.3 / manual run) ---');

  assert(mayChangeCeiling({ role: 'OWNER' }), 'OWNER may move the autonomy ceiling');
  assert(!mayChangeCeiling({ role: 'ADMIN' }), 'ADMIN may not move the autonomy ceiling');
  assert(!mayChangeCeiling({ role: 'MANAGER' }), 'MANAGER may not move the autonomy ceiling');
  assert(mayChangeCeiling({ role: 'ADMIN', isSuperAdmin: true }), 'Platform superadmin may override');

  assert(isRunnable('ACTIVE'), 'An ACTIVE policy is runnable');
  assert(!isRunnable('DRAFT'), 'A DRAFT policy is not runnable');
  assert(!isRunnable('PAUSED'), 'A PAUSED policy is not runnable');
  assert(!isRunnable(null), 'A missing status is not runnable');
}

function testAutonomyMapping() {
  console.log('\n--- 2. Autonomy mapping (Rule 14 §5) ---');

  const suggest = resolveExecution(basePolicy({ autonomy: 'SUGGEST' }), 0);
  assert(suggest.actionStatus === 'SUGGESTED', 'SUGGEST produces a suggestion, never an action', suggest.actionStatus);
  assert(suggest.needsApproval === false, 'SUGGEST does not create an approval request');

  const approve = resolveExecution(basePolicy({ autonomy: 'APPROVE' }), 100000);
  assert(approve.actionStatus === 'PENDING_APPROVAL', 'APPROVE level asks a human', approve.actionStatus);

  const auto = resolveExecution(basePolicy({ autonomy: 'AUTO' }), 100000);
  assert(auto.actionStatus === 'READY', 'AUTO executes inside limits', auto.actionStatus);
  assert(auto.needsApproval === false, 'AUTO does not create an approval request');

  const fullBig = resolveExecution(basePolicy({ autonomy: 'FULL' }), 3_000_000);
  assert(fullBig.actionStatus === 'PENDING_APPROVAL', '₹30,000 outstanding forces approval even at FULL', fullBig.actionStatus);
  assert(/threshold/.test(fullBig.reason || ''), 'The reason names the amount threshold', fullBig.reason);

  const callTool = resolveExecution(
    basePolicy({ autonomy: 'FULL', action: { tool: 'lms.propose_parent_call', args: {} } }),
    0
  );
  assert(callTool.actionStatus === 'PENDING_APPROVAL', 'Parent call is always human-approved', callTool.actionStatus);

  const unknownTool = resolveExecution(basePolicy({ action: { tool: 'crm.do_magic', args: {} } }), 0);
  assert(unknownTool.actionStatus === 'PENDING_APPROVAL', 'An unknown tool can never execute');

  // Review finding: quiet hours must depend on an explicit outreach flag, not on kind === 'write'.
  assert(
    isOutreachPolicy(basePolicy({ action: { tool: 'lms.send_fee_reminder', args: {} } })),
    'A message tool is outreach (quiet hours apply)'
  );
  assert(
    !isOutreachPolicy(basePolicy({ action: { tool: 'desk.triage_ticket', args: {} } })),
    'Ticket triage is a write tool but not outreach'
  );
}

function testDecidableGuard() {
  console.log('\n--- 3. A decided or expired approval cannot be decided twice ---');

  const pending = { status: 'PENDING' as const, expires_at: new Date(Date.now() + 3600_000).toISOString() };
  assert(!throwsSync(() => assertDecidable(pending)), 'A fresh PENDING approval is decidable');

  assert(
    throwsSync(() => assertDecidable({ ...pending, status: 'APPROVED' as any })),
    'An already approved request is rejected'
  );
  assert(
    throwsSync(() => assertDecidable({ ...pending, status: 'REJECTED' as any })),
    'An already rejected request is rejected'
  );
  assert(
    throwsSync(() => assertDecidable({ status: 'PENDING', expires_at: new Date(Date.now() - 1000).toISOString() })),
    'An expired request is rejected'
  );
}

async function testApprovalLifecycle() {
  console.log('\n--- 4. Approval lifecycle ---');

  const created = await ApprovalService.create({
    orgId: ORG,
    policyId: null,
    actionId: null,
    title: 'Fees reminder — 18 invoices',
    summary: '18 entities · ₹4,62,000',
    preview: { affected: 18, totalAmountPaise: 46200000 },
  });

  assert(!!created.approval_id, 'Approval is created with an id');
  assert(created.status === 'PENDING', 'New approvals are PENDING', String(created.status));
  const hoursToExpiry = (new Date(created.expires_at).getTime() - Date.now()) / 3600_000;
  assert(hoursToExpiry > 47 && hoursToExpiry <= 48.1, 'Deadline is 48 hours out', String(hoursToExpiry));

  const listed = await ApprovalService.list(ORG, 'PENDING');
  assert(Array.isArray(listed), 'Inbox returns an array');

  const decided = await ApprovalService.decide(ORG, created.approval_id, 'APPROVE', 'user-1', 'theek hai');
  assert(decided.status === 'APPROVED', 'Approval decision is recorded', String(decided.status));
  assert(decided.decided_by === 'user-1', 'Decider is stored for the audit trail');
  assert(!!decided.decided_at, 'Decision timestamp is stored');

  const badDecision = await (async () => {
    try {
      await ApprovalService.decide(ORG, created.approval_id, 'MAYBE');
      return false;
    } catch (err) {
      return err instanceof PolicyValidationError;
    }
  })();
  assert(badDecision, 'An invalid decision is rejected with PolicyValidationError');

  const expired = await ApprovalService.expireStale(ORG);
  assert(typeof expired === 'number', 'Expiry sweep reports how many it expired');
}

async function testExecutor() {
  console.log('\n--- 5. Executor: kill switch and no-op path ---');

  await AutonomyService.setKillSwitch(ORG, true);
  const blocked = await PolicyExecutor.execute(ORG, basePolicy(), null, 'MANUAL');
  assert(blocked.outcome === 'BLOCKED', 'Kill switch blocks execution', blocked.outcome);
  assert(/kill switch/i.test(blocked.reason || ''), 'The block reason is explicit', blocked.reason);
  assert(blocked.actionId === null, 'A blocked run creates no action');

  await AutonomyService.setKillSwitch(ORG, false);
  const noop = await PolicyExecutor.execute(ORG, basePolicy(), null, 'MANUAL');
  assert(noop.outcome === 'NOOP', 'Nothing to send means a clean no-op', noop.outcome);
  assert(noop.affected === 0, 'No-op reports zero affected entities');

  // Review finding: a tool without dry-run support must be BLOCKED, never DONE.
  const noPreview = await PolicyExecutor.execute(
    ORG,
    basePolicy({ action: { tool: 'lms.send_weekly_digest', args: {} } }),
    null,
    'MANUAL'
  );
  assert(noPreview.outcome === 'BLOCKED', 'A tool without a dry-run is blocked, not silently done', noPreview.outcome);
  assert(/dry-run/i.test(noPreview.reason || ''), 'The reason says the dry-run is unavailable', noPreview.reason);

  // Review finding: a retried outbox event must not execute twice.
  const first = await PolicyExecutor.execute(ORG, basePolicy(), 'policy-dedupe-1', 'EVENT', { sourceEventId: 'evt-review-1' });
  assert(first.outcome !== 'DUPLICATE', 'First delivery of an event is processed', first.outcome);
  const replay = await PolicyExecutor.execute(ORG, basePolicy(), 'policy-dedupe-1', 'EVENT', { sourceEventId: 'evt-review-1' });
  assert(replay.outcome === 'DUPLICATE', 'A replayed event is skipped as a duplicate', replay.outcome);

  const action = await ActionLedger.recordAction({
    orgId: ORG,
    tool: 'lms.send_fee_reminder',
    status: 'READY',
    autonomy: 'AUTO',
  });
  assert(!!action, 'Ledger accepts a READY action');

  const todayCount = await ActionLedger.countToday(ORG);
  assert(typeof todayCount === 'number' && todayCount >= 1, 'Daily action counter sees today\'s actions', String(todayCount));
}

async function testRoutes() {
  console.log('\n--- 6. New routes are mounted and guarded ---');

  const inbox = await app.request('/api/v1/ai-staff/approvals');
  assert(inbox.status === 401, 'Approvals inbox requires authentication', `status=${inbox.status}`);

  const decide = await app.request('/api/v1/ai-staff/approvals/abc/decide', { method: 'POST' });
  assert(decide.status === 401, 'Decide endpoint requires authentication', `status=${decide.status}`);

  const run = await app.request('/api/v1/ai-staff/policies/abc/run', { method: 'POST' });
  assert(run.status === 401, 'Manual run endpoint requires authentication', `status=${run.status}`);
}

async function run() {
  console.log('\n===== RUNNING AI STAFF APPROVALS SUITE =====\n');

  testQuietHours();
  testGuards();
  testAutonomyMapping();
  testDecidableGuard();
  await testApprovalLifecycle();
  await testExecutor();
  await testRoutes();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
