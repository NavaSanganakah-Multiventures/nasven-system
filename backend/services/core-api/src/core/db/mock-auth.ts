/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Mock-store shims for the two auth SQL statements that are not plain CRUD:
 *   - the `login_attempts` upsert (durable brute-force lockout);
 *   - the password-reset OTP attempt claim (increment + hash comparison).
 * Kept out of mock-store.ts so Rule 12's 250-line ceiling stays intact.
 */

interface MockResult {
  rows: any[];
  rowCount: number;
  command: string;
}

export function applyLoginAttemptUpsert(table: Map<string, any>, params: any[]): MockResult {
  const key = String(params[0] ?? '');
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const lockMs = Number(params[3] || 15 * 60 * 1000);
  const max = Number(params[2] || 5);
  const existing = Array.from(table.values()).find((r) => String(r.identifier) === key);
  const row = existing || {
    identifier: key,
    failed_attempts: 0,
    locked_until: null,
    last_attempt_at: new Date(now).toISOString(),
  };

  const lockActive = row.locked_until && new Date(row.locked_until).getTime() > now;
  const windowExpired =
    !row.last_attempt_at || new Date(row.last_attempt_at).getTime() < now - windowMs;

  if (!lockActive) {
    const expired = row.locked_until && new Date(row.locked_until).getTime() <= now;
    row.failed_attempts = expired || windowExpired ? 1 : Number(row.failed_attempts || 0) + 1;
    row.locked_until = row.failed_attempts >= max ? new Date(now + lockMs).toISOString() : null;
  }

  row.last_attempt_at = new Date(now).toISOString();
  if (!existing) table.set(key, row);
  return { rows: [row], rowCount: 1, command: 'INSERT' };
}

export function applyOtpAttemptClaim(target: Record<string, any>, params: any[]): MockResult {
  const expired = target.expires_at && new Date(target.expires_at).getTime() <= Date.now();
  if (target.is_used === true || expired) return { rows: [], rowCount: 0, command: 'UPDATE' };
  target.attempts = Number(target.attempts || 0) + 1;
  const matched = String(target.otp_hash) === String(params[1]);
  return {
    rows: [{ id: target.id, matched, attempts: target.attempts }],
    rowCount: 1,
    command: 'UPDATE',
  };
}

export function applyOAuthCodeClaim(rows: Array<Record<string, any>>, codeDigest: string): MockResult {
  const target = rows.find((r) => String(r.code_hash) === String(codeDigest) && !r.consumed_at);
  if (!target) return { rows: [], rowCount: 0, command: 'UPDATE' };
  target.consumed_at = new Date().toISOString();
  target.updated_at = target.consumed_at;
  return {
    rows: [
      {
        user_id: String(target.user_id || ''),
        scope: String(target.scope || 'openid profile email'),
        nonce: target.nonce ? String(target.nonce) : null,
      },
    ],
    rowCount: 1,
    command: 'UPDATE',
  };
}
