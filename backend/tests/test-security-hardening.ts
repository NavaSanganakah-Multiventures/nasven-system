/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security hardening regression tests (JWT algorithm pinning, bounded
 * pagination, two-factor method handling).
 *
 * Run: npx tsx backend/tests/test-security-hardening.ts
 */

import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { checkBackupHostGuard } from './test-backup-host-guard';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';
import { clampLimit, clampOffset } from '../services/core-api/src/core/http/pagination';
import {
  reportedTwoFactorMethod,
  resolveTwoFactorMethod,
} from '../services/core-api/src/modules/auth/two-factor-method';

let passed = 0;
let failed = 0;
const pending: Promise<void>[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, (err as Error).message);
    failed++;
  }
}

function testAsync(name: string, fn: () => Promise<void>) {
  pending.push(
    (async () => {
      try {
        await fn();
        console.log(`[PASS] ${name}`);
        passed++;
      } catch (err) {
        console.error(`[FAIL] ${name}:`, (err as Error).message);
        failed++;
      }
    })()
  );
}

/** Set env vars for one test and always restore the previous values. */
function withEnv(vars: Record<string, string | undefined>, fn: () => void): void {
  const saved: Record<string, string | undefined> = {};
  for (const key of Object.keys(vars)) saved[key] = process.env[key];
  try {
    for (const [key, value] of Object.entries(vars)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    fn();
  } finally {
    for (const key of Object.keys(vars)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

const SECRET = 'test-jwt-access-secret-for-hardening-0123456789';

// --- JWT algorithm pinning --------------------------------------------------

test('access tokens are verified with the HS256 algorithm pinned', () => {
  withEnv({ JWT_ACCESS_SECRET: SECRET }, () => {
    const token = CryptoEngine.signAccessToken({
      userId: 'usr_1',
      email: 'a@b.com',
      sessionId: 'ses_1',
      orgId: 'org_1',
      role: 'member',
      permissions: [],
      isSuperAdmin: false,
    });
    const decoded = CryptoEngine.verifyAccessToken(token);
    assert.equal(decoded.userId, 'usr_1');
  });
});

test('a token signed with a different algorithm is rejected', () => {
  withEnv({ JWT_ACCESS_SECRET: SECRET }, () => {
    const forged = jwt.sign({ userId: 'usr_1', email: 'a@b.com' }, SECRET, {
      algorithm: 'HS512',
      issuer: 'nasven-core-api',
    });
    assert.throws(() => CryptoEngine.verifyAccessToken(forged), /invalid algorithm|Invalid|jwt/i);

    const noneAlg = jwt.sign({ userId: 'usr_1' }, '', { algorithm: 'none' });
    assert.throws(() => CryptoEngine.verifyAccessToken(noneAlg));
  });
});

test('an expired-but-signed token is still accepted by the logout path only', () => {
  withEnv({ JWT_ACCESS_SECRET: SECRET }, () => {
    const expired = jwt.sign({ userId: 'usr_1' }, SECRET, {
      algorithm: 'HS256',
      issuer: 'nasven-core-api',
      expiresIn: '-1h',
    });
    assert.throws(() => CryptoEngine.verifyAccessToken(expired), /jwt expired/i);
    const decoded = CryptoEngine.verifyAccessTokenAllowExpired(expired);
    assert.equal(decoded.userId, 'usr_1');
  });
});

// --- Two-factor method handling ---------------------------------------------

test('EMAIL_OTP is the only accepted two-factor method', () => {
  assert.equal(resolveTwoFactorMethod(), 'EMAIL_OTP');
  assert.equal(resolveTwoFactorMethod('email_otp'), 'EMAIL_OTP');
  assert.equal(resolveTwoFactorMethod(' EMAIL_OTP '), 'EMAIL_OTP');
  assert.throws(() => resolveTwoFactorMethod('TOTP'), /TOTP verification is not available yet/);
  assert.throws(() => resolveTwoFactorMethod('SMS'), /Unsupported two-factor method/);
});

test('a stale stored method never locks the user out of their own login', () => {
  assert.equal(reportedTwoFactorMethod('EMAIL_OTP'), 'EMAIL_OTP');
  assert.equal(reportedTwoFactorMethod('TOTP'), 'EMAIL_OTP');
  assert.equal(reportedTwoFactorMethod('SMS'), 'EMAIL_OTP');
  assert.equal(reportedTwoFactorMethod(null), 'EMAIL_OTP');
  assert.equal(reportedTwoFactorMethod(undefined), 'EMAIL_OTP');
});

// --- Bounded pagination -----------------------------------------------------

test('pagination limits are clamped to a safe range', () => {
  assert.equal(clampLimit(undefined), 50);
  assert.equal(clampLimit(''), 50);
  assert.equal(clampLimit('0'), 50);
  assert.equal(clampLimit('-1'), 1);
  assert.equal(clampLimit('1000000'), 100);
  assert.equal(clampLimit('25'), 25);
  assert.equal(clampLimit('12.9'), 12);
  assert.equal(clampLimit('abc'), 50);
});

test('pagination offsets never go negative', () => {
  assert.equal(clampOffset(undefined), 0);
  assert.equal(clampOffset('-5'), 0);
  assert.equal(clampOffset('0'), 0);
  assert.equal(clampOffset('17'), 17);
});

async function main(): Promise<void> {
  await Promise.all(pending);
  try {
    await checkBackupHostGuard();
    passed++;
  } catch (err) {
    console.error('[FAIL] Backup host guard:', (err as Error).message);
    failed++;
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

void main();
