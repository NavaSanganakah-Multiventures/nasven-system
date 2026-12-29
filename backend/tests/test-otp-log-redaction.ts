/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security Verification Suite: OTP & PII Log Redaction (Rule 02 §10.2, Rule 15 §3.4)
 *
 * Ensures that 2FA OTP generation, 2FA resend, password-reset OTP dispatch,
 * and simulated/node mailer paths NEVER write plaintext OTP codes or raw email
 * addresses to stdout/stderr logs. Runs on the in-memory mock store (no DB).
 */

import type { Transporter } from 'nodemailer';
import { maskEmail, maskIp, sanitizeLogError } from '../services/core-api/src/core/observability/logger';
import { NodeMailAdapter } from '../services/core-api/src/core/adapters/mail/mail.node';
import { MockDatabaseStore } from '../services/core-api/src/core/db/mock-store';
import { TwoFactorService } from '../services/core-api/src/modules/auth/two-factor.service';
import { PasswordResetService } from '../services/core-api/src/modules/auth/password-reset.service';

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

function captureConsole(fn: () => Promise<void>): Promise<string[]> {
  const captured: string[] = [];
  const origLog = console.log;
  const origWarn = console.warn;
  const origError = console.error;
  const record = (...args: unknown[]) => {
    captured.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  };
  console.log = record;
  console.warn = record;
  console.error = record;
  return fn()
    .then(() => captured)
    .finally(() => {
      console.log = origLog;
      console.warn = origWarn;
      console.error = origError;
    });
}

async function testMaskHelpers() {
  console.log('--- 1. PII masking helpers ---');
  assert(maskEmail('dheetantra@nasven.com') === 'dh***@nasven.com', 'maskEmail masks local part');
  assert(maskEmail('a@b.com') === 'a***@b.com', 'maskEmail handles short local parts');
  assert(maskEmail('invalid') === 'redacted', 'maskEmail redacts malformed email');
  assert(maskIp('203.0.113.42') === '203.0.x.x', 'maskIp masks last two IPv4 octets');
  assert(maskIp('2401:4900:1c68:8c14::1') === '2401:4900::*', 'maskIp masks IPv6 suffix');
  const sanitized = sanitizeLogError(new Error('550 5.1.1 <dheetantra@nasven.com>: Recipient address rejected'));
  assert(!sanitized.includes('dheetantra@nasven.com'), 'sanitizeLogError strips raw email from SMTP error');
  assert(sanitized.includes('dh***@nasven.com'), 'sanitizeLogError preserves masked email & error context');
}

async function testNodeMailerErrorRedaction() {
  console.log('\n--- 3. NodeMailAdapter SMTP failure log redaction ---');
  const adapter = new NodeMailAdapter();
  adapter.resolveTransport = async () => ({
    from: { name: 'NASVEN', address: 'noreply@nasven.com' },
    transporter: {
      sendMail: async () => {
        throw new Error('550 5.1.1 <dheetantra@nasven.com>: User unknown');
      },
    } as unknown as Transporter,
  });

  const logs = await captureConsole(async () => {
    await adapter.send({
      orgId: '00000000-0000-0000-0000-000000000099',
      to: 'dheetantra@nasven.com',
      subject: 'Test',
      html: '<p>Test</p>',
    });
  });
  const joined = logs.join('\n');
  assert(!joined.includes('dheetantra@nasven.com'), 'mailer.send_failed log strips recipient email from SMTP error');
  assert(joined.includes('dh***@nasven.com'), 'mailer.send_failed log retains masked email identifier');
}

async function testNoOtpOrRawEmailLogged() {
  console.log('\n--- 2. TwoFactorService & PasswordResetService log redaction ---');
  const targetEmail = 'dheetantra@nasven.com';
  const masked = maskEmail(targetEmail);

  let challengeOtp = '';
  let twoFactorToken = '';
  const challengeLogs = await captureConsole(async () => {
    const res = await TwoFactorService.generateChallenge(
      { id: '00000000-0000-0000-0000-000000000101', email: targetEmail, full_name: 'Acharya Ji' },
      { ipAddress: '203.0.113.42', userAgent: 'RedactionTest/1.0' }
    );
    challengeOtp = res.devOtp || '';
    twoFactorToken = res.twoFactorToken;
  });

  const challengeJoined = challengeLogs.join('\n');
  assert(challengeOtp.length === 6, 'Non-production challenge returns 6-digit devOtp for test');
  assert(!challengeJoined.includes(challengeOtp), '2FA challenge logs do NOT contain plaintext OTP');
  assert(!challengeJoined.includes(targetEmail), '2FA challenge logs do NOT contain raw email');
  assert(challengeJoined.includes(masked), '2FA challenge structured log uses masked email');

  // Backdate OTP rows so resend cooldown check allows immediate resend in test.
  const otpTable = MockDatabaseStore.getInstance().getTable('user_otps');
  for (const row of otpTable.values()) {
    row.created_at = new Date(Date.now() - 120 * 1000).toISOString();
  }

  const resendLogs = await captureConsole(async () => {
    await TwoFactorService.resendTwoFactor(twoFactorToken);
  });
  const resendJoined = resendLogs.join('\n');
  assert(!resendJoined.includes(targetEmail), '2FA resend logs do NOT contain raw email');
  assert(!/:\s*\d{6}\b/.test(resendJoined), '2FA resend logs do NOT leak a 6-digit OTP code');

  let resetOtp = '';
  const resetLogs = await captureConsole(async () => {
    const res = await PasswordResetService.forgotPassword(targetEmail);
    resetOtp = res.devOtp || '';
  });
  const resetJoined = resetLogs.join('\n');
  assert(resetOtp.length === 6, 'Non-production password reset returns 6-digit devOtp for test');
  assert(!resetJoined.includes(resetOtp), 'Password reset logs do NOT contain plaintext OTP');
  assert(!resetJoined.includes(targetEmail), 'Password reset logs do NOT contain raw email');
  assert(resetJoined.includes(masked), 'Password reset structured log uses masked email');
}

async function run() {
  console.log('\n===== RUNNING OTP & PII LOG REDACTION SUITE =====\n');
  await testMaskHelpers();
  await testNoOtpOrRawEmailLogged();
  await testNodeMailerErrorRedaction();
  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
