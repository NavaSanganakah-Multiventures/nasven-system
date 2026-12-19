/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork AI providers — shared metadata, masking, transient header builder
 * and per-user default provider resolution (migration 0096).
 *
 * Raw API keys stay server-side: encrypted at rest (CryptoEngine
 * AES-256-GCM), decrypted only to build per-request LangGraph headers or a
 * connection test. They never enter API responses, logs or metadata.
 */

import { db } from '../../core/db/pool';
import { logger } from '../../core/observability/logger';
import { CryptoEngine } from '../../core/security/crypto';
import { integrations } from '../../core/config/env.integrations';

export const AI_PROVIDERS = [
  'sarvam',
  'vertex',
  'oracle',
  'groq',
  'opencode',
  'gemini',
  'local_ai',
] as const;

export type AiProvider = (typeof AI_PROVIDERS)[number];

export const AI_PROVIDER_DEFAULTS: Record<AiProvider, string> = {
  sarvam: 'sarvam-105b',
  vertex: 'gemini-3.5-flash-lite',
  oracle: '',
  groq: 'llama-3.3-70b-versatile',
  opencode: 'big-pickle',
  gemini: 'gemini-3.5-flash-lite',
  // Self-hosted Vishtuti: one provider, several installed checkpoints.
  // "text" = the text-oriented master model; "speech" = the speech-oriented
  // vach-hd model. The server matches these tokens against version dirs.
  local_ai: 'master',
};

export const AI_PROVIDER_LOCATION_RE = /^[a-z0-9-]{1,40}$/;

export interface AiProviderConfig {
  provider: AiProvider;
  apiKey: string;
  model: string;
  project?: string;
  location?: string;
  region?: string;
}

export interface AiProviderRow {
  id: string;
  user_id: string;
  provider: string;
  api_key_encrypted: string;
  model: string;
  project: string | null;
  location: string | null;
  region: string | null;
  enabled: boolean;
  is_default: boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface AiProviderView {
  id: string;
  provider: AiProvider;
  apiKeyMasked: string;
  model: string;
  project: string | null;
  location: string | null;
  region: string | null;
  enabled: boolean;
  isDefault: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export function isAiProvider(value: string): value is AiProvider {
  return (AI_PROVIDERS as readonly string[]).includes(value);
}

/** Masked hint for UI: never reveals the key, only its last 4 chars. */
export function maskApiKey(key: string): string {
  if (key.length < 8) return '••••';
  return `••••${key.slice(-4)}`;
}

/** Transient loopback headers for runs/wait and runs/stream only. */
export function providerHeaders(
  cfg: AiProviderConfig | null | undefined
): Record<string, string> {
  if (!cfg) return {};
  // local_ai runs keyless on our own server: send no key header when unset.
  if (!cfg.apiKey && cfg.provider !== 'local_ai') return {};
  const headers: Record<string, string> = {
    'x-cowork-ai-provider': cfg.provider,
  };
  if (cfg.apiKey) headers['x-cowork-ai-key'] = cfg.apiKey;
  if (cfg.model) headers['x-cowork-ai-model'] = cfg.model;
  if (cfg.project) headers['x-cowork-ai-project'] = cfg.project;
  if (cfg.location) headers['x-cowork-ai-location'] = cfg.location;
  if (cfg.region) headers['x-cowork-ai-region'] = cfg.region;
  return headers;
}

/** Picks the enabled row to use: per-message override wins, else default/first. */
export function selectProviderRow(
  rows: AiProviderRow[],
  override?: string | null
): (AiProviderRow & { provider: AiProvider }) | null {
  const usable = rows.filter(
    (r): r is AiProviderRow & { provider: AiProvider } => r.enabled && isAiProvider(r.provider)
  );
  if (!usable.length) return null;
  if (override && isAiProvider(override)) {
    const hit = usable.find((r) => r.provider === override);
    if (hit) return hit;
  }
  return usable.find((r) => r.is_default) ?? usable[0];
}

/** Enabled provider for a user (optional per-message override). When the
 *  user has no usable row, the self-hosted Vishtuti model is the default:
 *  it runs on our own server and needs no API key. */
export async function resolveUserAiProvider(
  userId: string,
  providerOverride?: string | null
): Promise<AiProviderConfig | null> {
  const localDefault: AiProviderConfig = {
    provider: 'local_ai',
    apiKey: integrations.localAiToken(),
    model: AI_PROVIDER_DEFAULTS.local_ai,
  };
  try {
    const result = await db.query<AiProviderRow>(
      `SELECT * FROM cowork_ai_providers
       WHERE user_id = $1 AND enabled = TRUE
       ORDER BY is_default DESC, updated_at DESC`,
      [userId]
    );
    const row = selectProviderRow(result.rows, providerOverride);
    if (!row) return localDefault;
    const apiKey =
      row.provider === 'local_ai'
        ? // The Vishtuti server may require VISHTUTI_TOKEN (deployed env):
          // send it when configured, never the per-user DB placeholder.
          integrations.localAiToken()
        : CryptoEngine.decryptAiKey(row.api_key_encrypted);
    // local_ai needs no key at all (our own server); others need one.
    if (!apiKey && row.provider !== 'local_ai') return localDefault;
    return {
      provider: row.provider,
      apiKey,
      model: row.model || '',
      project: row.project || undefined,
      location: row.location || undefined,
      region: row.region || undefined,
    };
  } catch (err) {
    logger.warn('cowork_ai_provider_resolve_failed', {
      error: err instanceof Error ? err.message : 'unknown error',
    });
    return null;
  }
}
