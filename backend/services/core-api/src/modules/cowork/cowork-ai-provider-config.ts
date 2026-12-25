/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork AI provider config resolution — pure helpers for save/test field
 * semantics, split from the service to stay under the Rule 12 line limit.
 *
 * Absent (undefined) means "not sent — keep/fall back to the saved value";
 * an explicit empty string means "deliberately cleared". Conflating the
 * two made saved Vertex/Oracle fields impossible to clear (H14) and made
 * connection tests hit different endpoints than chat (H1a).
 */

import { CoworkError } from './cowork.types';
import {
  AI_PROVIDER_DEFAULTS,
  AiProvider,
  AiProviderRow,
} from './cowork-ai';

export interface TestAiProviderInputShape {
  provider: AiProvider;
  apiKey?: string;
  model: string;
  project?: string;
  location?: string;
  region?: string;
}

/** Save-time field resolution: absent keeps saved, explicit empty clears. */
export function resolveSavedProviderField(
  inputValue: string | undefined,
  existingValue: string | null | undefined
): string | null {
  if (inputValue === undefined) return existingValue ?? null;
  return inputValue || null;
}

/** A disabled provider must not be the default: the list would show a
 *  "default" badge that runtime selection correctly ignores (L24). */
export function assertProviderDefaultEnabled(enabled: boolean, isDefault: boolean): void {
  if (!enabled && isDefault) {
    throw new CoworkError(400, 'INVALID_INPUT', 'बंद प्रदाता डिफ़ॉल्ट नहीं हो सकता — पहले सक्षम कीजिए या डिफ़ॉल्ट हटाइए');
  }
}

/** Implicit default selection never makes a disabled provider the default.
 * An explicitly requested disabled default remains a validation error. */
export function resolveProviderDefault(
  enabled: boolean,
  requestedDefault: boolean | undefined,
  existingDefault: boolean | undefined,
  providerCount: number
): boolean {
  const isDefault = requestedDefault ?? (enabled && (existingDefault ?? providerCount === 0));
  assertProviderDefaultEnabled(enabled, isDefault);
  return isDefault;
}

export interface ResolvedTestProviderConfig {
  provider: AiProvider;
  apiKey: string;
  model: string;
  project?: string;
  location?: string;
  region?: string;
}

/**
 * Connection-test config resolution (H1a): fields the caller did not send
 * (undefined) fall back to the saved row — project/location/region included,
 * not just key/model. An explicit empty string is a deliberate clear and
 * does NOT fall back. The saved key is decrypted only when needed.
 */
export function resolveTestProviderConfig(
  input: TestAiProviderInputShape,
  saved: AiProviderRow | null,
  readSavedKey: (encrypted: string) => string
): ResolvedTestProviderConfig {
  let apiKey = (input.apiKey ?? '').trim();
  if (!apiKey && saved) {
    try {
      apiKey = readSavedKey(saved.api_key_encrypted);
    } catch {
      if (input.provider !== 'local_ai') {
        throw new CoworkError(400, 'INVALID_INPUT', 'सहेजी गई कुंजी पढ़ी नहीं जा सकी — कुंजी फिर से सहेजें');
      }
    }
  }
  const field = (value: string | undefined, savedValue: string | null): string | undefined =>
    value !== undefined ? value || undefined : savedValue || undefined;
  return {
    provider: input.provider,
    apiKey,
    model: input.model.trim() || saved?.model || AI_PROVIDER_DEFAULTS[input.provider],
    project: field(input.project, saved?.project ?? null),
    location: field(input.location, saved?.location ?? null),
    region: field(input.region, saved?.region ?? null),
  };
}
