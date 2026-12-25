/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork AI providers service — per-user CRUD with AES-256-GCM encrypted
 * keys (migration 0096). Public views only expose a masked hint; raw keys
 * are decrypted only for probe / LangGraph headers.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { CoworkError } from './cowork.types';
import {
  AI_PROVIDER_DEFAULTS,
  AiProvider,
  AiProviderRow,
  AiProviderView,
  isAiProvider,
  maskApiKey,
} from './cowork-ai';
import { probeProvider } from './cowork-ai-probe';
import {
  assertProviderDefaultEnabled,
  resolveSavedProviderField,
  resolveTestProviderConfig,
} from './cowork-ai-provider-config';

export interface UpsertAiProviderInput {
  provider: AiProvider;
  apiKey?: string;
  model: string;
  project?: string;
  location?: string;
  region?: string;
  enabled?: boolean;
  isDefault?: boolean;
}

export interface TestAiProviderInput {
  provider: AiProvider;
  apiKey?: string;
  model: string;
  project?: string;
  location?: string;
  region?: string;
}

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(text, params)).rows;
}

function toView(row: AiProviderRow): AiProviderView {
  let apiKeyMasked = '••••';
  try {
    apiKeyMasked = maskApiKey(CryptoEngine.decryptAiKey(row.api_key_encrypted));
  } catch {
    /* unreadable ciphertext still yields a masked placeholder */
  }
  return {
    id: row.id,
    provider: row.provider as AiProvider,
    apiKeyMasked,
    model: row.model,
    project: row.project,
    location: row.location,
    region: row.region,
    enabled: row.enabled,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listProviders(userId: string): Promise<AiProviderView[]> {
  const rows = await q<AiProviderRow>(
    `SELECT * FROM cowork_ai_providers
     WHERE user_id = $1
     ORDER BY is_default DESC, updated_at DESC`,
    [userId]
  );
  return rows.filter((r) => isAiProvider(r.provider)).map(toView);
}

export async function upsertProvider(
  userId: string,
  input: UpsertAiProviderInput
): Promise<AiProviderView> {
  const provider = input.provider;
  const model = input.model.trim();
  const apiKey = (input.apiKey ?? '').trim();
  if (provider === 'oracle' && !model) {
    throw new CoworkError(400, 'INVALID_INPUT', 'Oracle Cloud AI के लिए मॉडल आवश्यक है');
  }
  // local_ai is our own server-side model: no user API key exists for it.
  const effectiveKey = provider === 'local_ai' ? apiKey || 'local' : apiKey;
  try {
    const row = await db.transaction(async (tx) => {
      const existing = (
        await tx(
          'SELECT * FROM cowork_ai_providers WHERE user_id = $1 AND provider = $2',
          [userId, provider]
        )
      ).rows[0] as AiProviderRow | undefined;
      if (!existing && !effectiveKey) {
        throw new CoworkError(400, 'INVALID_INPUT', 'API कुंजी आवश्यक है');
      }
      const count = (
        await tx(
          'SELECT COUNT(*)::int AS c FROM cowork_ai_providers WHERE user_id = $1',
          [userId]
        )
      ).rows[0] as { c: number } | undefined;
      const encrypted = effectiveKey
        ? CryptoEngine.encryptAiKey(effectiveKey)
        : existing!.api_key_encrypted;
      const enabled = input.enabled ?? existing?.enabled ?? true;
      const isDefault = input.isDefault ?? existing?.is_default ?? (count?.c ?? 0) === 0;
      assertProviderDefaultEnabled(enabled, isDefault);
      if (isDefault) {
        await tx(
          `UPDATE cowork_ai_providers SET is_default = FALSE
           WHERE user_id = $1 AND provider <> $2 AND is_default = TRUE`,
          [userId, provider]
        );
      }
      const saved = (
        await tx(
          `INSERT INTO cowork_ai_providers
             (user_id, provider, api_key_encrypted, model, project, location, region, enabled, is_default)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (user_id, provider) DO UPDATE SET
             api_key_encrypted = EXCLUDED.api_key_encrypted,
             model = EXCLUDED.model,
             project = EXCLUDED.project,
             location = EXCLUDED.location,
             region = EXCLUDED.region,
             enabled = EXCLUDED.enabled,
             is_default = EXCLUDED.is_default,
             updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [
            userId,
            provider,
            encrypted,
            model,
            resolveSavedProviderField(input.project, existing?.project),
            resolveSavedProviderField(input.location, existing?.location),
            resolveSavedProviderField(input.region, existing?.region),
            enabled,
            isDefault,
          ]
        )
      ).rows[0] as AiProviderRow;
      return saved;
    });
    return toView(row);
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw new CoworkError(409, 'CONFLICT', 'डिफ़ॉल्ट प्रदाता बदल रहा है — दोबारा प्रयास करें');
    }
    throw err;
  }
}

export async function deleteProvider(
  userId: string,
  provider: AiProvider
): Promise<void> {
  await db.transaction(async (tx) => {
    const deleted = (
      await tx(
        'DELETE FROM cowork_ai_providers WHERE user_id = $1 AND provider = $2 RETURNING id',
        [userId, provider]
      )
    ).rows;
    if (!deleted.length) throw new CoworkError(404, 'NOT_FOUND', 'AI प्रदाता नहीं मिला');
    await tx(
      `UPDATE cowork_ai_providers SET is_default = TRUE
       WHERE id = (
         SELECT id FROM cowork_ai_providers
         WHERE user_id = $1 AND enabled = TRUE
         ORDER BY updated_at DESC LIMIT 1
       )
       AND NOT EXISTS (
         SELECT 1 FROM cowork_ai_providers WHERE user_id = $1 AND is_default = TRUE
       )`,
      [userId]
    );
  });
}

export async function testProvider(
  userId: string,
  input: TestAiProviderInput
): Promise<{ provider: string; model: string }> {
  const apiKey = (input.apiKey ?? '').trim();
  // Load the saved row whenever anything is missing — including
  // project/location/region, which the row-list "जाँचें" button never sends
  // (it sends only {provider}). Previously those fell to probe defaults,
  // so a saved Vertex/Oracle row could test against the wrong endpoint
  // while chat used the saved values (H1a).
  const needsSaved =
    !apiKey ||
    !input.model.trim() ||
    input.project === undefined ||
    input.location === undefined ||
    input.region === undefined;
  const saved = needsSaved
    ? (
        await q<AiProviderRow>(
          'SELECT * FROM cowork_ai_providers WHERE user_id = $1 AND provider = $2',
          [userId, input.provider]
        )
      )[0] ?? null
    : null;
  if (!saved && !apiKey && input.provider !== 'local_ai') {
    throw new CoworkError(400, 'INVALID_INPUT', 'API कुंजी आवश्यक है');
  }
  const cfg = resolveTestProviderConfig(input, saved, (encrypted) =>
    CryptoEngine.decryptAiKey(encrypted)
  );
  if (input.provider === 'oracle' && !cfg.model) {
    throw new CoworkError(400, 'INVALID_INPUT', 'Oracle Cloud AI के लिए मॉडल आवश्यक है');
  }
  return probeProvider(cfg);
}
