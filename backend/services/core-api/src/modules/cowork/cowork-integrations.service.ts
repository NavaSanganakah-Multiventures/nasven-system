/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork integrations service — user-owned MCP servers and custom HTTP APIs
 * (migration 0097). Secrets are AES-256-GCM encrypted and never returned:
 * list views expose only a masked tail. Only the core-api dials these URLs.
 */

import { db } from '../../core/db/pool';
import {
  CoworkError,
  CoworkCustomApiRow,
  CoworkMcpServerRow,
} from './cowork.types';
import {
  assertSafeIntegrationUrl,
  encryptSecret,
  maskSecret,
  safeIntegrationUrl,
} from './cowork-integration-secrets';

const MAX_PER_KIND = 20;

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(text, params)).rows;
}

function mcpView(row: CoworkMcpServerRow) {
  return {
    id: row.id,
    kind: 'mcp' as const,
    name: row.name,
    transport: row.transport,
    url: row.url,
    authHeaderName: row.auth_header_name,
    authValueMasked: maskSecret(row.auth_value_encrypted),
    oauthStatus: row.oauth_access_token_encrypted ? 'connected' : row.oauth_pkce_verifier_encrypted ? 'pending' : 'none',
    hasOAuthClient: Boolean(row.oauth_client_id),
    enabled: row.enabled,
    lastStatus: row.last_status,
    lastCheckedAt: row.last_checked_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function apiView(row: CoworkCustomApiRow) {
  return {
    id: row.id,
    kind: 'custom_api' as const,
    name: row.name,
    url: row.base_url,
    httpMethod: row.http_method,
    authType: row.auth_type,
    authKeyName: row.auth_key_name,
    authValueMasked: maskSecret(row.auth_value_encrypted),
    documentsPath: row.documents_path,
    enabled: row.enabled,
    lastStatus: row.last_status,
    lastCheckedAt: row.last_checked_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listIntegrations(userId: string) {
  const [mcp, apis] = await Promise.all([
    q<CoworkMcpServerRow>(
      'SELECT * FROM cowork_mcp_servers WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    ),
    q<CoworkCustomApiRow>(
      'SELECT * FROM cowork_custom_apis WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    ),
  ]);
  return { mcpServers: mcp.map(mcpView), customApis: apis.map(apiView) };
}

export interface McpServerInput {
  name: string;
  url: string;
  transport?: string;
  authHeaderName?: string;
  authValue?: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  enabled?: boolean;
}

export async function saveMcpServer(userId: string, input: McpServerInput) {
  const existing = await q<{ id: string }>(
    'SELECT id FROM cowork_mcp_servers WHERE user_id = $1 AND name = $2',
    [userId, input.name]
  );
  if (!existing.length) {
    const count = await q<{ c: number }>(
      'SELECT COUNT(*)::int AS c FROM cowork_mcp_servers WHERE user_id = $1',
      [userId]
    );
    if ((count[0]?.c ?? 0) >= MAX_PER_KIND) {
      throw new CoworkError(409, 'LIMIT_EXCEEDED', `MCP सर्वर सीमा पूर्ण है (अधिकतम ${MAX_PER_KIND})`);
    }
  }
  const transport = input.transport === 'sse' ? 'sse' : 'http';
  const rows = await q<CoworkMcpServerRow>(
    `INSERT INTO cowork_mcp_servers
       (user_id, name, transport, url, auth_header_name, auth_value_encrypted,
        oauth_client_id, oauth_client_secret_encrypted, enabled)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (user_id, name) DO UPDATE SET
       transport = EXCLUDED.transport,
       url = EXCLUDED.url,
       auth_header_name = EXCLUDED.auth_header_name,
       auth_value_encrypted = COALESCE(EXCLUDED.auth_value_encrypted, cowork_mcp_servers.auth_value_encrypted),
       oauth_client_id = COALESCE(EXCLUDED.oauth_client_id, cowork_mcp_servers.oauth_client_id),
       oauth_client_secret_encrypted = COALESCE(EXCLUDED.oauth_client_secret_encrypted, cowork_mcp_servers.oauth_client_secret_encrypted),
       enabled = EXCLUDED.enabled,
       updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      userId,
      input.name,
      transport,
      await assertSafeIntegrationUrl(input.url),
      (input.authHeaderName ?? '').trim() || null,
      encryptSecret(input.authValue),
      (input.oauthClientId ?? '').trim() || null,
      encryptSecret(input.oauthClientSecret),
      input.enabled ?? true,
    ]
  );
  return mcpView(rows[0]);
}

export async function deleteMcpServer(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_mcp_servers WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'MCP सर्वर नहीं मिला');
}

export async function getMcpServer(userId: string, id: string): Promise<CoworkMcpServerRow> {
  const rows = await q<CoworkMcpServerRow>(
    'SELECT * FROM cowork_mcp_servers WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'MCP सर्वर नहीं मिला');
  return rows[0];
}

export interface CustomApiInput {
  name: string;
  baseUrl: string;
  httpMethod?: string;
  authType?: string;
  authKeyName?: string;
  authValue?: string;
  documentsPath?: string;
  enabled?: boolean;
}

const AUTH_TYPES = new Set(['none', 'bearer', 'header', 'query']);

export async function saveCustomApi(userId: string, input: CustomApiInput) {
  const existing = await q<{ id: string }>(
    'SELECT id FROM cowork_custom_apis WHERE user_id = $1 AND name = $2',
    [userId, input.name]
  );
  if (!existing.length) {
    const count = await q<{ c: number }>(
      'SELECT COUNT(*)::int AS c FROM cowork_custom_apis WHERE user_id = $1',
      [userId]
    );
    if ((count[0]?.c ?? 0) >= MAX_PER_KIND) {
      throw new CoworkError(409, 'LIMIT_EXCEEDED', `कस्टम API सीमा पूर्ण है (अधिकतम ${MAX_PER_KIND})`);
    }
  }
  const authType = AUTH_TYPES.has(input.authType ?? '') ? (input.authType as string) : 'none';
  if (authType !== 'none' && !(input.authKeyName ?? '').trim() && authType !== 'bearer') {
    throw new CoworkError(400, 'INVALID_INPUT', 'authKeyName आवश्यक है');
  }
  const rows = await q<CoworkCustomApiRow>(
    `INSERT INTO cowork_custom_apis
       (user_id, name, base_url, http_method, auth_type, auth_key_name,
        auth_value_encrypted, documents_path, enabled)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (user_id, name) DO UPDATE SET
       base_url = EXCLUDED.base_url,
       http_method = EXCLUDED.http_method,
       auth_type = EXCLUDED.auth_type,
       auth_key_name = EXCLUDED.auth_key_name,
       auth_value_encrypted = COALESCE(EXCLUDED.auth_value_encrypted, cowork_custom_apis.auth_value_encrypted),
       documents_path = EXCLUDED.documents_path,
       enabled = EXCLUDED.enabled,
       updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      userId,
      input.name,
      await assertSafeIntegrationUrl(input.baseUrl),
      input.httpMethod === 'POST' ? 'POST' : 'GET',
      authType,
      (input.authKeyName ?? '').trim() || null,
      encryptSecret(input.authValue),
      (input.documentsPath ?? 'documents').trim().slice(0, 200) || 'documents',
      input.enabled ?? true,
    ]
  );
  return apiView(rows[0]);
}

export async function deleteCustomApi(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_custom_apis WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'कस्टम API नहीं मिला');
}

export async function getCustomApi(userId: string, id: string): Promise<CoworkCustomApiRow> {
  const rows = await q<CoworkCustomApiRow>(
    'SELECT * FROM cowork_custom_apis WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'कस्टम API नहीं मिला');
  return rows[0];
}

export async function markIntegrationStatus(
  kind: 'mcp' | 'custom_api',
  id: string,
  status: 'ok' | 'error'
): Promise<void> {
  const table = kind === 'mcp' ? 'cowork_mcp_servers' : 'cowork_custom_apis';
  await q(`UPDATE ${table} SET last_status = $2, last_checked_at = CURRENT_TIMESTAMP WHERE id = $1`, [
    id,
    status,
  ]);
}

