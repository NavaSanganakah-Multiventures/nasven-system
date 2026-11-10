/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: AI Staff outbound packs (Phase 1, slice 2)
 *
 * Verifies that:
 * 1. Templates render only when every required variable is present, and a
 *    missing name/amount fails loudly instead of sending a broken message.
 * 2. Phone numbers are normalised so opt-out and dedupe see the same number.
 * 3. Only allow-listed tools can be dispatched; fee reminders are not yet.
 * 4. The only transport is the log transport, on the WhatsApp channel — SMS is
 *    not part of this pipeline at all, so nothing can be sent from here.
 * 5. Quiet hours are computed on the organisation's clock, not the server's.
 * 6. Dispatch refuses an unknown action and an invalid opt-out phone.
 * 7. The new routes are mounted and require authentication.
 *
 * No database, no network: NODE_ENV=test uses the in-memory mock store.
 */

import { app } from '../services/core-api/src/index';
import {
  MESSAGE_TEMPLATES,
  renderTemplate,
  normalisePhone,
  TemplateError,
} from '../services/core-api/src/modules/ai-staff/messaging/messaging.templates';
import { localDateDisplay } from '../services/core-api/src/core/time/org-clock';
import {
  LogTransport,
  selectTransport,
} from '../services/core-api/src/modules/ai-staff/messaging/messaging.transport';
import {
  PACKS,
  dispatchableTools,
  formatRupees,
} from '../services/core-api/src/modules/ai-staff/messaging/messaging.packs';
import {
  DispatchError,
  isConsentBlocked,
  isDispatchableTool,
  isQuietNow,
  MessagingDispatch,
} from '../services/core-api/src/modules/ai-staff/messaging/messaging.dispatch';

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

function testTemplates() {
  console.log('--- 1. Templates ---');
  const body = renderTemplate('absence_alert', {
    parent: 'Ramesh Verma',
    student: 'Aarav Verma',
    date: '10/11/2026',
    school: 'Saraswati Vidya Mandir',
  });

  assert(body.includes('Aarav Verma'), 'The student name is rendered', body.slice(0, 40));
  assert(body.includes('Ramesh Verma'), 'The guardian name is rendered');
  assert(body.includes('Saraswati Vidya Mandir'), 'The school signs the message');
  assert(!body.includes('{{'), 'No placeholder is left in the output');

  let missingVar = false;
  try {
    renderTemplate('absence_alert', { parent: 'Ramesh', student: 'Aarav', date: '10/11/2026' });
  } catch (err: any) {
    missingVar = err instanceof TemplateError && /school/.test(err.message);
  }
  assert(missingVar, 'A missing required variable throws and names it');

  let unknownTemplate = false;
  try {
    renderTemplate('does_not_exist', {});
  } catch (err: any) {
    unknownTemplate = err instanceof TemplateError;
  }
  assert(unknownTemplate, 'An unknown template key throws');
}

function testPhones() {
  console.log('\n--- 2. Phone normalisation ---');
  assert(normalisePhone('+91 98765-43210') === '9876543210', 'Spaces, dashes and +91 are stripped', normalisePhone('+91 98765-43210'));
  assert(normalisePhone('9876543210') === '9876543210', 'A plain number is untouched');
  assert(normalisePhone('09876543210') === '9876543210', 'A leading zero is dropped');
  assert(
    normalisePhone('+91 98765 43210') === normalisePhone('9876543210'),
    'Two spellings of the same parent normalise to one number'
  );
  assert(normalisePhone('') === '', 'An empty number stays empty');
  assert(normalisePhone(undefined) === '', 'A missing number becomes empty');
}

function testOrgDate() {
  console.log('\n--- 2c. Message date uses the organisation clock ---');
  // 20:00Z is 01:30 IST the next day — the body must not show the UTC day.
  assert(
    localDateDisplay(new Date('2026-11-10T20:00:00Z'), 'Asia/Kolkata') === '11/11/2026',
    'The displayed date follows the org timezone',
    localDateDisplay(new Date('2026-11-10T20:00:00Z'), 'Asia/Kolkata')
  );
  assert(
    localDateDisplay(new Date('2026-11-10T20:00:00Z'), 'UTC') === '10/11/2026',
    'The same instant is a different day in UTC',
    localDateDisplay(new Date('2026-11-10T20:00:00Z'), 'UTC')
  );
}

function testConsent() {
  console.log('\n--- 2b. DPDP consent guard ---');
  assert(isConsentBlocked(null) === false, 'No consent record means an operational message is allowed');
  assert(isConsentBlocked({ granted: true }) === false, 'A granted consent does not block');
  assert(isConsentBlocked({ granted: false }) === true, 'A refused consent blocks');
  assert(
    isConsentBlocked({ granted: true, revoked_at: '2026-11-01T00:00:00Z' }) === true,
    'A revoked consent blocks even when granted is still true'
  );
}

function testToolAllowlist() {
  console.log('\n--- 3. Dispatchable tools (packs) ---');
  assert(isDispatchableTool('lms.send_absence_alert'), 'The absence alert is dispatchable');
  assert(isDispatchableTool('books.send_invoice_reminder'), 'The Books invoice reminder is dispatchable');
  assert(dispatchableTools().length === 2, 'Exactly two packs are registered', String(dispatchableTools().length));
  assert(!isDispatchableTool('lms.send_fee_reminder'), 'The LMS fee tool stays policy-only');
  assert(!isDispatchableTool('lms.propose_parent_call'), 'Calls are never dispatched by this pipeline');
  assert(!isDispatchableTool('books.delete_invoice'), 'An arbitrary tool is refused');

  console.log('\n--- 3b. Pack definitions ---');
  assert(PACKS['lms.send_absence_alert'].templateKey === 'absence_alert', 'Absence pack renders the absence template');
  assert(PACKS['lms.send_absence_alert'].purpose === 'ABSENCE_ALERT', 'Absence pack carries its consent purpose');
  assert(PACKS['books.send_invoice_reminder'].templateKey === 'fee_reminder', 'Fee pack renders the fee template');
  assert(PACKS['books.send_invoice_reminder'].purpose === 'FEE_REMINDER', 'Fee pack carries its consent purpose');
  assert(formatRupees(462000) === '4,62,000', 'Amounts use Indian digit grouping', formatRupees(462000));
  assert(formatRupees(-1000) === '0', 'A negative balance never becomes a demand', formatRupees(-1000));
  assert(formatRupees(0) === '0', 'A zero balance formats as 0');
  assert(formatRupees(Number.NaN) === '0', 'A non-numeric amount formats as 0');

  const templateKeys = MESSAGE_TEMPLATES.map((template) => template.key);
  assert(
    Object.values(PACKS).every((pack) => templateKeys.includes(pack.templateKey)),
    'Every pack points at a template that actually exists',
    Object.values(PACKS).map((p) => p.templateKey).join(', ')
  );

  const feeVars = PACKS['books.send_invoice_reminder'].vars(
    {
      entityId: 'inv-1',
      name: 'Aarav Verma',
      parent: 'Ramesh Verma',
      phone: '9876543210',
      invoiceNumber: 'INV-2026-0001',
      amountRupees: 12500,
    },
    { date: '10/11/2026', school: 'Saraswati Vidya Mandir' }
  );
  assert(feeVars.amount === '12,500', 'The fee template gets the formatted amount', String(feeVars.amount));
  assert(feeVars.student === 'Aarav Verma' && feeVars.school === 'Saraswati Vidya Mandir', 'Student and school are passed through');
}

function testTransport() {
  console.log('\n--- 4. Transport: WhatsApp log only, no SMS ---');
  const transport = selectTransport();
  assert(transport instanceof LogTransport, 'The log transport is the only implementation');
  assert(transport.channel === 'WHATSAPP', 'The channel is WhatsApp', transport.channel);

  // SMS was removed on purpose: an old env flag must not resurrect a sender.
  process.env.MESSAGING_TRANSPORT = 'plivo';
  const withLegacyFlag = selectTransport();
  assert(withLegacyFlag instanceof LogTransport, 'MESSAGING_TRANSPORT=plivo no longer selects an SMS sender');
  assert(withLegacyFlag.channel === 'WHATSAPP', 'The channel stays WhatsApp even with the legacy flag');
  delete process.env.MESSAGING_TRANSPORT;
}

function testQuietHours() {
  console.log('\n--- 5. Quiet hours on the organisation clock ---');
  const settings = { quiet_hours_start: '21:00', quiet_hours_end: '09:00', timezone: 'Asia/Kolkata' };

  // India has no DST, so 17:00Z is always 22:30 IST and 04:30Z is always 10:00 IST.
  assert(isQuietNow(new Date('2026-11-10T17:00:00Z'), settings), '22:30 IST is quiet');
  assert(!isQuietNow(new Date('2026-11-10T04:30:00Z'), settings), '10:00 IST is not quiet');
  assert(
    !isQuietNow(new Date('2026-11-10T17:00:00Z'), { ...settings, timezone: 'UTC' }),
    'The same instant is not quiet in UTC (17:00) but is in IST (22:30)'
  );
}

async function testDispatchGuards() {
  console.log('\n--- 6. Dispatch guards ---');
  const org = '00000000-0000-0000-0000-0000000000d1';
  const user = '00000000-0000-0000-0000-0000000000d2';

  let notFound = false;
  try {
    await MessagingDispatch.dispatchAction(org, user, '00000000-0000-0000-0000-0000000000ee');
  } catch (err: any) {
    notFound = err instanceof DispatchError && err.code === 'ACTION_NOT_FOUND';
  }
  assert(notFound, 'An unknown action is refused with ACTION_NOT_FOUND');

  let badPhone = false;
  try {
    await MessagingDispatch.addOptOut(org, user, '123', 'ALL', 'test');
  } catch (err: any) {
    badPhone = err instanceof DispatchError && err.code === 'INVALID_PHONE';
  }
  assert(badPhone, 'An invalid phone is refused');

  const added = await MessagingDispatch.addOptOut(org, user, '+91 90000-11111', 'ALL', 'parent request');
  assert(added.phone === '9000011111', 'A valid opt-out is stored normalised', added.phone);
  assert(added.channel === 'ALL', 'The channel is recorded');
}

async function testRoutes() {
  console.log('\n--- 7. Routes are mounted and guarded ---');
  const dispatchRoute = await app.request('/api/v1/ai-staff/actions/abc/dispatch', { method: 'POST' });
  assert(dispatchRoute.status === 401, 'Dispatch requires authentication', `status=${dispatchRoute.status}`);

  const optOuts = await app.request('/api/v1/ai-staff/opt-outs');
  assert(optOuts.status === 401, 'Opt-out list requires authentication', `status=${optOuts.status}`);

  const log = await app.request('/api/v1/ai-staff/dispatch-log');
  assert(log.status === 401, 'Dispatch log requires authentication', `status=${log.status}`);
}

async function run() {
  console.log('\n===== RUNNING AI STAFF DISPATCH SUITE =====\n');

  testTemplates();
  testPhones();
  testOrgDate();
  testConsent();
  testToolAllowlist();
  testTransport();
  testQuietHours();
  await testDispatchGuards();
  await testRoutes();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
