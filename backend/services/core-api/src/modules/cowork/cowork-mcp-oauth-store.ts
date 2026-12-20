/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Persistence for per-server MCP OAuth state (migration 0101): client
 * registration, PKCE verifier, access/refresh tokens, and the single-use
 * browser state rows (provider column carries `mcp:<serverId>`).
 * Secrets are encrypted at rest; only key names ever surface in views.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { encryptSecret } from './cowork-integration-secrets';
import type { McpOAuthTokens } from './cowork-mcp-oauth';

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(text, params)).rows;
}

export async function saveMcpOAuthRegistration(
  serverId: string,
  opts: { clientId: string; clientSecret?: string; tokenEndpoint: string }
): Promise<void> {
  await q(
    `UPDATE cowork_mcp_servers
     SET oauth_client_id = $2,
         oauth_client_secret_encrypted = COALESCE($3, oauth_client_secret_encrypted),
         oauth_token_endpoint = $4,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [serverId, opts.clientId, encryptSecret(opts.clientSecret), opts.tokenEndpoint]
  );
}

export async function setMcpPkceVerifier(serverId: string, verifier: string | null): Promise<void> {
  await q('UPDATE cowork_mcp_servers SET oauth_pkce_verifier_encrypted = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [
    serverId,
    verifier ? encryptSecret(verifier) : null,
  ]);
}

export async function saveMcpOAuthTokens(serverId: string, tokens: McpOAuthTokens): Promise<void> {
  await q(
    `UPDATE cowork_mcp_servers
     SET oauth_access_token_encrypted = $2,
         oauth_refresh_token_encrypted = COALESCE($3, oauth_refresh_token_encrypted),
         oauth_expires_at = $4,
         oauth_scope = COALESCE($5, oauth_scope),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [
      serverId,
      CryptoEngine.encryptAes256Gcm(tokens.accessToken),
      tokens.refreshToken ? encryptSecret(tokens.refreshToken) : null,
      tokens.expiresAt.toISOString(),
      tokens.scope ?? null,
    ]
  );
}

export async function clearMcpOAuthTokens(serverId: string): Promise<void> {
  await q(
    `UPDATE cowork_mcp_servers
     SET oauth_access_token_encrypted = NULL,
         oauth_refresh_token_encrypted = NULL,
         oauth_expires_at = NULL,
         oauth_pkce_verifier_encrypted = NULL,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [serverId]
  );
}

export async function createMcpOAuthState(userId: string, serverId: string): Promise<string> {
  const provider = `mcp:${serverId}`.slice(0, 40);
  await q('DELETE FROM cowork_oauth_states WHERE user_id = $1 AND provider = $2', [userId, provider]);
  const raw = CryptoEngine.generateSecureToken(32);
  await q(
    `INSERT INTO cowork_oauth_states (state_hash, user_id, provider, expires_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '10 minutes')`,
    [CryptoEngine.sha256(raw), userId, provider]
  );
  return raw;
}

export async function consumeMcpOAuthState(rawState: string): Promise<{ userId: string; provider: string } | null> {
  const rows = await q<{ user_id: string; provider: string }>(
    `DELETE FROM cowork_oauth_states
     WHERE state_hash = $1 AND expires_at > CURRENT_TIMESTAMP RETURNING user_id, provider`,
    [CryptoEngine.sha256(rawState)]
  );
  return rows[0] ? { userId: rows[0].user_id, provider: rows[0].provider } : null;
}
