/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Refresh-token rotation service (extracted from auth.service.ts, Rule 12).
 *
 * On every refresh the presented token is rotated: the stored hash becomes
 * the previous hash (60s grace for concurrent-tab races), a fresh token is
 * issued, and replaying a rotated-out token after the grace window revokes
 * the whole session (theft signal). Sessions also have an absolute ceiling
 * (SESSION_ABSOLUTE_DAYS) so sliding inactivity can never keep a stolen token
 * alive forever.
 * OAuth-issued sessions are bound to their client_id (migration 0076).
 * Audit reference: plan/security-audit-2026-12-13.md.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { sessionPolicy } from '../../core/security/session-policy';
import { AdminAccessError } from './admin-access';
import { SecurityAuditService } from './security-audit.service';
import {
  resolveActiveMembership,
  touchUserSession,
  rotateSessionRefreshToken,
} from './org-resolution.helper';

export interface RefreshResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  clientId: string | null;
  // Epoch seconds of the session's last explicit authentication (reauth if
  // present, else session creation) — threaded into OIDC id_token auth_time.
  authTime?: number;
}

export async function refreshSessionTokens(
  rawRefreshToken: string,
  requireSuperAdmin = false,
  expectedClientId?: string | null
): Promise<RefreshResult> {
  const refreshHash = CryptoEngine.sha256(rawRefreshToken);
  const selectSession = (col: string) =>
    db.query(
      `SELECT s.*, u.email, u.is_superadmin, u.last_active_org_id FROM user_sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.${col} = $1`,
      [refreshHash]
    );
  let sessionRes = await selectSession('refresh_token_hash');
  if (sessionRes.rows.length === 0) {
    // Rotated-out token inside its grace window (concurrent tabs) — the
    // rotation helper below decides grace vs reuse by timestamp.
    sessionRes = await selectSession('previous_refresh_token_hash').catch(() => ({ rows: [] } as any));
  }

  if (sessionRes.rows.length === 0) {
    throw new Error('Invalid or expired refresh token');
  }

  const session = sessionRes.rows[0];
  if (requireSuperAdmin && !session.is_superadmin) throw new AdminAccessError();
  // OAuth-issued sessions are bound to their client (migration 0076):
  // a refresh token minted for client A must not exchange at client B.
  // Strict: when a client is expected, an unbound (NULL client) session is
  // not eligible either — it was never issued to that client.
  if (expectedClientId && session.client_id !== expectedClientId) {
    throw new Error('Invalid or expired refresh token');
  }
  const now = Date.now();
  const lastActive = new Date(session.last_active_at || session.created_at || now).getTime();
  const createdAt = new Date(session.created_at || now).getTime();
  if (now - createdAt > sessionPolicy.absoluteMs) {
    await db.query('DELETE FROM user_sessions WHERE id = $1', [session.id]);
    throw new Error(
      'सत्र की अधिकतम आयु पूरी हो गई। (Session expired after reaching its maximum lifetime)'
    );
  }
  if (now - lastActive > sessionPolicy.idleMs || new Date(session.expires_at).getTime() < now) {
    await db.query('DELETE FROM user_sessions WHERE id = $1', [session.id]);
    throw new Error(
      `सत्र ${sessionPolicy.idleDays} दिन की अक्रियता के कारण समाप्त हो चुका है। (Session expired due to ${sessionPolicy.idleDays} days of inactivity)`
    );
  }

  const rotation = await rotateSessionRefreshToken(
    session,
    refreshHash,
    () => CryptoEngine.generateSecureToken(32),
    (raw) => CryptoEngine.sha256(raw)
  );
  if (rotation.action === 'reuse') {
    await db.query('DELETE FROM user_sessions WHERE id = $1', [session.id]).catch(() => {});
    SecurityAuditService.recordEvent({
      userId: session.user_id, email: session.email, eventType: 'REFRESH_TOKEN_REUSE',
      severity: 'CRITICAL',
    }).catch(() => {});
    throw new Error('Invalid or expired refresh token');
  }
  const effectiveRefreshToken = rotation.action === 'unavailable' ? rawRefreshToken : rotation.newRawToken;

  await touchUserSession(session.id, createdAt + sessionPolicy.absoluteMs);

  const active = await resolveActiveMembership(session.user_id, session.last_active_org_id || null);
  const { orgId, role, permissions } = active;

  const newAccessToken = CryptoEngine.signAccessToken({
    userId: session.user_id,
    email: session.email,
    sessionId: session.id,
    orgId,
    role,
    permissions,
    isSuperAdmin: Boolean(session.is_superadmin),
  });

  const authCandidates = [session.last_reauthenticated_at, session.created_at]
    .map((v: any) => (v ? new Date(v).getTime() : NaN))
    .filter((n: number) => Number.isFinite(n));
  const authTime = authCandidates.length ? Math.floor(Math.max(...authCandidates) / 1000) : undefined;

  return {
    accessToken: newAccessToken,
    refreshToken: effectiveRefreshToken,
    expiresIn: sessionPolicy.accessTtl,
    clientId: session.client_id ?? null,
    authTime,
  };
}
