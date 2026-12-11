/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Consultation call lifecycle tests (real DB).
 *
 * The token endpoint opens a call (call_status IN_PROGRESS). Before this
 * endpoint existed nothing ever closed it, so a finished consultation stayed
 * "in progress" forever and no duration was recorded.
 *
 * Run (real DB): USE_REAL_DB=true npx tsx backend/tests/test-telephony-call-lifecycle.ts
 */

import assert from 'node:assert/strict';
import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';

const STAMP = Date.now();

async function run(): Promise<void> {
  console.log('\n===== RUNNING CONSULTATION CALL LIFECYCLE SUITE =====\n');

  const email = `call.lifecycle.${STAMP}@nasven.com`;
  const password = 'CallLifecycle@123';

  // 1. Register + verify + login a user (the client side of the call).
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Call Tester', email, password }),
  });
  const regJson = (await regRes.json()) as any;
  assert.equal(regRes.status, 201, `User registration succeeded (status=${regRes.status})`);

  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });

  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginJson = (await loginRes.json()) as any;
  const token = String(loginJson.data?.tokens?.accessToken || '');
  const userId = String(loginJson.data?.user?.id || '');
  assert.ok(token && userId, 'Logged in user token and userId received');

  // 2. An unauthenticated call-end must be refused.
  const anon = await app.request(`/api/v1/astrology/consultations/${STAMP}/call/end`, { method: 'POST' });
  assert.equal(anon.status, 401, `Unauthenticated call-end must return 401 (status=${anon.status})`);

  // 3. A malformed appointment id must be refused with 400, not 500.
  const badId = await app.request('/api/v1/astrology/consultations/not-a-uuid/call/end', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(badId.status, 400, `Malformed appointment id must return 400 (status=${badId.status})`);

  // 4. A well-formed but unknown appointment must be refused with 404.
  const unknown = await app.request(`/api/v1/astrology/consultations/${STAMP}-0000-4000-8000-000000000000/call/end`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(unknown.status, 404, `Unknown appointment must return 404 (status=${unknown.status})`);

  // 5. A real appointment: the call can be closed and the state is recorded.
  const orgRes = await db.query<{ org_id: string }>(
    `SELECT org_id FROM astrology_appointments LIMIT 1`
  );
  const orgId = orgRes.rows[0]?.org_id;
  if (!orgId) {
    console.log('[SKIP] no appointment fixture in this database — lifecycle state check skipped');
  } else {
    const apptRes = await db.query<{ id: string }>(
      `INSERT INTO astrology_appointments
         (org_id, user_id, token, consultation_mode, status, payment_status, fee_paise,
          client_name, phone, preferred_date, preferred_slot)
       VALUES ($1, $2, $3, 'call', 'CONFIRMED', 'PAID', 0, 'Call Tester', '+919999999999', CURRENT_DATE, '10:00 AM')
       RETURNING id`,
      [orgId, userId, `CALL_LIFECYCLE_${STAMP}`]
    );
    const appointmentId = String(apptRes.rows[0].id);
    assert.ok(appointmentId, 'Appointment fixture created');

    await db.query(
      `UPDATE astrology_appointments
          SET call_status = 'IN_PROGRESS', call_room = 'nasven-CALL_LIFECYCLE', call_started_at = CURRENT_TIMESTAMP - INTERVAL '90 seconds'
        WHERE id = $1`,
      [appointmentId]
    );

    const ended = await app.request(`/api/v1/astrology/consultations/${appointmentId}/call/end`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(ended.status, 200, `Call end accepted (status=${ended.status})`);

    const after = await db.query<{
      call_status: string;
      call_ended_at: Date | null;
      call_duration_seconds: number | null;
    }>(
      `SELECT call_status, call_ended_at, call_duration_seconds
         FROM astrology_appointments WHERE id = $1`,
      [appointmentId]
    );
    const row = after.rows[0];
    assert.equal(row?.call_status, 'COMPLETED', 'call_status is COMPLETED after the call ends');
    assert.ok(row?.call_ended_at, 'call_ended_at is recorded');
    assert.ok(
      Number(row?.call_duration_seconds) >= 89 && Number(row?.call_duration_seconds) <= 130,
      `call_duration_seconds reflects the elapsed time (got ${row?.call_duration_seconds})`
    );

    // 6. Closing again is idempotent — the first outcome stands.
    const again = await app.request(`/api/v1/astrology/consultations/${appointmentId}/call/end`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(again.status, 200, 'Closing an already closed call is accepted');

    const afterAgain = await db.query<{ call_status: string }>(
      'SELECT call_status FROM astrology_appointments WHERE id = $1',
      [appointmentId]
    );
    assert.equal(afterAgain.rows[0]?.call_status, 'COMPLETED', 'call_status stays COMPLETED');

    await db.query('DELETE FROM astrology_appointments WHERE id = $1', [appointmentId]);
  }

  console.log('\n===== CONSULTATION CALL LIFECYCLE SUITE: PASSED =====\n');
}

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n[FAIL] Consultation call lifecycle suite:', error);
    process.exit(1);
  });
