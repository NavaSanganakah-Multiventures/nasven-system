/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared session guard.
 *
 * Every middleware that accepts a Bearer access token must run the same session
 * check. Before this file existed, only the core auth middleware did: the
 * astrology middleware verified the JWT and nothing else, so a session whose
 * owner was busy calculating charts was never touched. Its `last_active_at`
 * stayed at login time, the inactivity window closed anyway, and the
 * refresh call that followed the access-token expiry failed with a dead
 * session. That is the "refresh token does not work" report.
 */

import { db } from '../core/db/pool';
import type { TokenPayload } from '../core/security/crypto';
import { sessionPolicy } from '../core/security/session-policy';
import { touchUserSession } from '../modules/auth/org-resolution.helper';

const ACTIVITY_THROTTLE_MS = 60 * 1000; // 1 minute

export type SessionCheck =
  | { ok: true }
  | { ok: false; status: 401; code: string; message: string };

/**
 * Validates the DB session behind an access-token payload and slides its
 * inactivity window. A token without a sessionId is rejected outright: every
 * issuance path (login, refresh, 2FA, OAuth exchange, org switch/create) binds
 * the session it verified, so a session-less token can only be a forgery or a
 * stale pre-binding token — and accepting it would exempt it from revocation
 * and inactivity expiry entirely.
 */
export async function checkUserSession(payload: TokenPayload): Promise<SessionCheck> {
  if (!payload.sessionId) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_REQUIRED',
      message: 'This access token is not bound to a sign-in session. Please log in again.',
    };
  }

  let sessionRes;
  try {
    sessionRes = await db.query(
      `SELECT last_active_at, expires_at, created_at FROM user_sessions WHERE id = $1`,
      [payload.sessionId]
    );
  } catch (err: any) {
    if (err?.message?.includes('last_active_at')) {
      sessionRes = await db.query(
        `SELECT created_at AS last_active_at, expires_at, created_at FROM user_sessions WHERE id = $1`,
        [payload.sessionId]
      );
    } else {
      throw err;
    }
  }

  if (sessionRes.rows.length === 0) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_REVOKED',
      message: 'Session has been revoked or expired. Please log in again.',
    };
  }

  const { last_active_at, expires_at, created_at } = sessionRes.rows[0];
  const now = Date.now();
  const lastActiveTime = new Date(last_active_at || expires_at).getTime();
  const createdAt = new Date(created_at || lastActiveTime).getTime();
  const expiresAtTime = new Date(expires_at).getTime();

  // Fail closed on a corrupt row: NaN makes every comparison below false, which
  // would accept the session with no policy applied at all.
  if (!Number.isFinite(createdAt) || !Number.isFinite(lastActiveTime) || !Number.isFinite(expiresAtTime)) {
    await db.query(`DELETE FROM user_sessions WHERE id = $1`, [payload.sessionId]).catch(() => {});
    return {
      ok: false,
      status: 401,
      code: 'SESSION_REVOKED',
      message: 'Session record is invalid. Please log in again.',
    };
  }

  // Absolute ceiling first: an attacker (or a very old tab) must not be able to
  // keep a session alive forever just by generating traffic.
  if (now - createdAt > sessionPolicy.absoluteMs) {
    await db.query(`DELETE FROM user_sessions WHERE id = $1`, [payload.sessionId]).catch(() => {});
    return {
      ok: false,
      status: 401,
      code: 'SESSION_ABSOLUTE_EXPIRED',
      message: 'Session reached its maximum lifetime. Please log in again.',
    };
  }

  if (now - lastActiveTime > sessionPolicy.idleMs || expiresAtTime < now) {
    // Awaited: a fire-and-forget delete let the next query still see the dead
    // session (the inactivity suite asserts the row is gone when the 401 is
    // returned). The delete is never fatal — the token is rejected regardless.
    await db.query(`DELETE FROM user_sessions WHERE id = $1`, [payload.sessionId]).catch(() => {});
    return {
      ok: false,
      status: 401,
      code: 'SESSION_INACTIVE_EXPIRED',
      message: `Auth token expired after ${sessionPolicy.idleDays} days of inactivity. Please log in again.`,
    };
  }

  // Account-state revalidation (audit 2026-12-13): a still-valid JWT must not
  // keep working after the account is removed or its org membership is
  // revoked/deactivated. Superadmins are exempt from the membership leg
  // (their authority is platform-wide and DB-rechecked in rbacMiddleware).
  const userRes = await db.query<{ is_superadmin: boolean }>(
    'SELECT is_superadmin FROM users WHERE id = $1',
    [payload.userId]
  );
  if (userRes.rows.length === 0) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_REVOKED',
      message: 'Account no longer exists. Please log in again.',
    };
  }
  if (!userRes.rows[0].is_superadmin && payload.orgId) {
    const memberRes = await db.query(
      `SELECT id FROM organization_members
       WHERE org_id = $1 AND user_id = $2 AND is_active = TRUE`,
      [payload.orgId, payload.userId]
    );
    if (memberRes.rows.length === 0) {
      return {
        ok: false,
        status: 401,
        code: 'MEMBERSHIP_REVOKED',
        message: 'Organization membership is no longer active. Please log in again.',
      };
    }
  }

  if (now - lastActiveTime > ACTIVITY_THROTTLE_MS) {
    // Awaited so the slide is durable before the request continues (a dropped
    // promise would leave the old timestamp in place), but never fatal.
    await touchUserSession(payload.sessionId, createdAt + sessionPolicy.absoluteMs).catch(() => {});
  }

  return { ok: true };
}
