/**
 * VartaLekh article/optimization generation only. No DB, publishing, or
 * provider calls except the explicitly supplied generation interface.
 */
import type { AiGenerateRequest, AiProviderName } from '../ai/adapters/ai.interface';

export type AiOutcome<T> = { ok: true; data: T } | { ok: false; reason: 'unavailable' | 'invalid' | 'failed' };

type EditorialGenerationSource = {
  getCapabilities(): Promise<readonly { provider: string; state: string }[]>;
  generateText(request: AiGenerateRequest): Promise<{ provider: string; text: string }>;
};

type ParseObject = (text: string) => Record<string, unknown> | null;

/** The current Catalyst and deterministic adapters produce local templates,
 * not model inference. Configuration metadata alone does not validate output.
 */
export function isEditorialInferenceProvider(provider: string): provider is Extract<AiProviderName, 'cloudflare' | 'gemini' | 'local'> {
  return provider === 'cloudflare' || provider === 'gemini' || provider === 'local';
}

export async function generateEditorialJson(
  source: EditorialGenerationSource,
  prompt: string,
  systemInstruction: string,
  parse: ParseObject,
): Promise<AiOutcome<Record<string, unknown>>> {
  let text: string;
  try {
    const caps = await source.getCapabilities();
    if (!caps.some((c) => c.state === 'AVAILABLE' && isEditorialInferenceProvider(c.provider))) {
      return { ok: false, reason: 'unavailable' };
    }
    const result = await source.generateText({ prompt, systemInstruction, maxTokens: 2048 });
    if (!isEditorialInferenceProvider(result.provider)) {
      return { ok: false, reason: 'unavailable' };
    }
    if (!result.text.trim()) return { ok: false, reason: 'invalid' };
    text = result.text;
  } catch {
    // A failed capability probe or inference call is an operational failure,
    // not proof that no inference provider was configured.
    return { ok: false, reason: 'failed' };
  }

  const parsed = parse(text);
  if (parsed) return { ok: true, data: parsed };
  // Preserve the one best-effort repair attempt for an actual model response.
  // A templated repair is not editorial output, irrespective of its label.
  try {
    const repair = await source.generateText({
      prompt: `Convert the following text into a single valid JSON object with the same keys. Output ONLY the JSON, no explanations.\n\n${text.slice(0, 6000)}`,
      systemInstruction,
      maxTokens: 4096,
    });
    if (isEditorialInferenceProvider(repair.provider) && repair.text.trim()) {
      const reparsed = parse(repair.text);
      if (reparsed) return { ok: true, data: reparsed };
    }
  } catch {
    /* repair is best-effort; fall through to honest invalid */
  }
  return { ok: false, reason: 'invalid' };
}
