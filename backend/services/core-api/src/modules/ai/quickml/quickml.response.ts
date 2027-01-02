/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Strict parser for the QuickML LLM predict response:
 * {"data":[{"data":"<text>"}],"usage":{"prompt_tokens":n,"completion_tokens":n,"total_tokens":n},"model":"<id>"}
 * Anything else is malformed (null), so spend is never settled from guessed numbers.
 */

import { QUICKML_DISCLAIMER } from '../prompts/quickml-jyotish-system';

const MAX_RESPONSE_CHARS = 64 * 1024;
const MAX_TEXT_CHARS = 16_000;
/** UTF-8 bytes read from the wire: 4 bytes per char at most. */
const MAX_RESPONSE_BYTES = MAX_RESPONSE_CHARS * 4;

export interface QuickMlPrediction {
  text: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 10_000_000;

export function parsePredictResponse(raw: string): QuickMlPrediction | null {
  if (raw.length > MAX_RESPONSE_CHARS) return null;
  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!body || typeof body !== 'object') return null;
  const first = Array.isArray(body.data) && body.data.length === 1 ? body.data[0] : null;
  const text = first && typeof first === 'object' ? first.data : null;
  if (typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT_CHARS) return null;
  const usage = body.usage;
  if (!usage || !isCount(usage.prompt_tokens) || !isCount(usage.completion_tokens) || !isCount(usage.total_tokens)) {
    return null;
  }
  if (typeof body.model !== 'string' || !/^[\w.:/-]{1,128}$/.test(body.model)) return null;
  return {
    text,
    model: body.model,
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
  };
}

/** Rule 20: the answer always ends with the disclaimer, whether or not the model wrote it. */
export function withDisclaimer(text: string): string {
  const trimmed = text.trimEnd();
  return trimmed.endsWith(QUICKML_DISCLAIMER) ? trimmed : `${trimmed}\n\n${QUICKML_DISCLAIMER}`;
}

/** Reads the body up to a hard byte limit; null when it is larger or unreadable. */
export async function readBodyLimited(res: Response): Promise<string | null> {
  if (!res.body) return null;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  return Buffer.concat(chunks).toString('utf8');
}
