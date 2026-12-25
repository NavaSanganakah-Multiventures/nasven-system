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
import { CoworkError } from './cowork.types';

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
  if (!cfg) throw new CoworkError(503, 'AI_PROVIDER_CONFIG_UNAVAILABLE', 'AI प्रदाता का विन्यास उपलब्ध नहीं है');
  // local_ai runs keyless on our own server: send no key header when unset.
  if (!cfg.apiKey && cfg.provider !== 'local_ai') {
    throw new CoworkError(400, 'AI_PROVIDER_KEY_REQUIRED', 'चुने हुए AI प्रदाता की कुंजी उपलब्ध नहीं है');
  }
  const headers: Record<string, string> = {
    'x-cowork-ai-provider': cfg.provider,
  };
  if (cfg.apiKey) headers['x-cowork-ai-key'] = cfg.apiKey;
  const model = cfg.model.trim() || AI_PROVIDER_DEFAULTS[cfg.provider];
  if (!model) throw new CoworkError(400, 'AI_PROVIDER_MODEL_REQUIRED', 'चुने हुए AI प्रदाता का मॉडल आवश्यक है');
  headers['x-cowork-ai-model'] = model;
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
  if (override) return usable.find((r) => r.provider === override) ?? null;
  return usable.find((r) => r.is_default) ?? usable[0];
}

/** Resolve the requested choice without substituting another provider on failure. */
export function resolveProviderChoice(
  rows: AiProviderRow[],
  providerOverride: string | null | undefined,
  localToken: string,
  readKey: (encrypted: string) => string
): AiProviderConfig {
  const row = selectProviderRow(rows, providerOverride);
  if (!row) {
    const implicitLocal = providerOverride === 'local_ai' && !rows.some(r => r.provider === 'local_ai');
    if (providerOverride && !implicitLocal) {
      throw new CoworkError(400, 'AI_PROVIDER_NOT_CONFIGURED', 'चुना हुआ AI प्रदाता सक्षम नहीं है');
    }
    return { provider: 'local_ai', apiKey: localToken, model: AI_PROVIDER_DEFAULTS.local_ai };
  }
  let apiKey: string;
  try {
    apiKey = row.provider === 'local_ai' ? localToken : readKey(row.api_key_encrypted);
  } catch {
    // The callback is only key decoding; never surface the raw crypto exception.
    throw new CoworkError(400, 'AI_PROVIDER_KEY_UNREADABLE', 'चुने हुए AI प्रदाता की सहेजी गई कुंजी पढ़ी नहीं जा सकी');
  }
  if (!apiKey && row.provider !== 'local_ai') {
    throw new CoworkError(400, 'AI_PROVIDER_KEY_REQUIRED', 'चुने हुए AI प्रदाता की कुंजी उपलब्ध नहीं है');
  }
  const model = row.model.trim() || AI_PROVIDER_DEFAULTS[row.provider];
  if (!model) throw new CoworkError(400, 'AI_PROVIDER_MODEL_REQUIRED', 'चुने हुए AI प्रदाता का मॉडल आवश्यक है');
  return {
    provider: row.provider, apiKey, model,
    project: row.project || undefined,
    location: row.location || undefined,
    region: row.region || undefined,
  };
}

/** Resolve a persisted choice or the built-in local provider; DB failure is distinct. */
export async function resolveUserAiProvider(
  userId: string,
  providerOverride?: string | null
): Promise<AiProviderConfig> {
  let rows: AiProviderRow[];
  try {
    // Include only the requested disabled row, if any, to distinguish it
    // from the built-in local provider. Selection still requires enabled.
    const result = await db.query<AiProviderRow>(
      `SELECT * FROM cowork_ai_providers
       WHERE user_id = $1 AND (enabled = TRUE OR provider = $2)
       ORDER BY is_default DESC, updated_at DESC`,
      [userId, providerOverride ?? null]
    );
    rows = result.rows;
  } catch {
    logger.warn('cowork_ai_provider_resolve_failed', { code: 'AI_PROVIDER_CONFIG_UNAVAILABLE' });
    throw new CoworkError(503, 'AI_PROVIDER_CONFIG_UNAVAILABLE', 'AI प्रदाता का विन्यास पढ़ा नहीं जा सका');
  }
  return resolveProviderChoice(rows, providerOverride, integrations.localAiToken(),
    encrypted => CryptoEngine.decryptAiKey(encrypted));
}
