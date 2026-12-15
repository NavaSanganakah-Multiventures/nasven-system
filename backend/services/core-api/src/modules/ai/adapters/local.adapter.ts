/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Local inference adapter — the rented GPU node (Ollama / vLLM)
 *
 * DELIBERATELY INERT BY DEFAULT.
 *   * Nothing is installed, pulled or provisioned from this process — ever.
 *     The inference node is prepared by a human, once, using the steps in
 *     `backend/docs/ai-providers.md` (Rule 08 §9, Rule 15 §1).
 *   * Until `LOCAL_AI_ENABLED=true` **and** `LOCAL_AI_BASE_URL` answers a health
 *     probe, `isAvailable()` returns false and the orchestrator simply skips it,
 *     so today the platform keeps using the cloud adapters exactly as before.
 *
 * The node is reached over the private WireGuard mesh (10.100.0.x) or localhost —
 * never over the public internet.
 */

import {
  AiGenerateRequest,
  AiGenerateResult,
  AiLeadRequest,
  AiLeadResult,
  AiProviderAdapter,
  AiReplyRequest,
  AiReplyResult,
} from './ai.interface';
import { integrations } from '../../../core/config/env.integrations';

const DEFAULT_MODEL = 'qwen2.5:7b-instruct';
const HEALTH_TIMEOUT_MS = 1500;

interface ChatChoice {
  message?: { content?: string };
}

function extractJsonPayload(text: string): Record<string, any> {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {}

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {}
  }

  const firstBrace = trimmed.indexOf('{');
  if (firstBrace !== -1) {
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = firstBrace; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === '\\') {
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(trimmed.slice(firstBrace, i + 1));
            } catch {}
            break;
          }
        }
      }
    }
  }

  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
  }
  throw new Error('No valid JSON object found in model response');
}

export class LocalAdapter implements AiProviderAdapter {
  public readonly name = 'local' as const;

  private get enabled(): boolean {
    return integrations.localAiEnabled();
  }

  private get baseUrl(): string {
    return integrations.localAiBaseUrl().replace(/\/+$/, '');
  }

  private get model(): string {
    return integrations.localAiModel() || DEFAULT_MODEL;
  }

  private get timeoutMs(): number {
    const configured = Number(integrations.localAiTimeoutMs() || '');
    return Number.isFinite(configured) && configured > 0 ? configured : 20000;
  }

  /** True only when the operator has enabled it and the node answers. */
  public async isAvailable(): Promise<boolean> {
    if (!this.enabled || !this.baseUrl) return false;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
    try {
      // Ollama exposes /api/tags; vLLM exposes /v1/models. Either 200 is enough.
      const probe = await fetch(`${this.baseUrl}/v1/models`, { signal: controller.signal });
      if (probe.ok) return true;
      const tags = await fetch(`${this.baseUrl}/api/tags`, { signal: controller.signal });
      return tags.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  public async generateText(req: AiGenerateRequest): Promise<AiGenerateResult> {
    if (!this.enabled || !this.baseUrl) {
      throw new Error('Local inference is not enabled on this deployment');
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Required by vLLM; harmless for Ollama's OpenAI-compatible endpoint.
          Authorization: `Bearer ${integrations.localAiToken() || 'local'}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: req.model || this.model,
          temperature: req.temperature ?? 0.2,
          max_tokens: req.maxTokens ?? 700,
          stream: false,
          messages: [
            ...(req.systemInstruction
              ? [{ role: 'system', content: req.systemInstruction }]
              : []),
            { role: 'user', content: req.prompt },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`Local node returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: ChatChoice[];
        usage?: { total_tokens?: number };
      };
      const text = payload?.choices?.[0]?.message?.content?.trim() || '';

      return {
        text,
        provider: 'local',
        model: req.model || this.model,
        latencyMs: Date.now() - startedAt,
        tokensUsed: payload?.usage?.total_tokens,
        fallbackOccurred: false,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public async suggestReply(req: AiReplyRequest): Promise<AiReplyResult> {
    const startedAt = Date.now();
    const result = await this.generateText({
      prompt: `Customer message: "${req.customerMessage}"\nTicket subject: "${req.ticketSubject}"\nWrite a short, polite reply.`,
      systemInstruction: 'You write concise customer support replies in the language of the customer.',
      temperature: 0.3,
      maxTokens: 400,
    });
    return {
      suggestedReply: result.text,
      confidence: 0.6,
      provider: 'local',
      latencyMs: Date.now() - startedAt,
    };
  }

  public async analyzeLead(req: AiLeadRequest): Promise<AiLeadResult> {
    const startedAt = Date.now();
    const result = await this.generateText({
      prompt: `Lead notes: ${req.notes || req.leadText || ''}\nReply with JSON: {"leadScore": 0-100, "qualityTier": "HOT|WARM|COLD", "recommendedNextStep": "..."}`,
      systemInstruction: 'You score sales leads. Reply with JSON only.',
      temperature: 0.1,
      maxTokens: 200,
    });

    let score = 50;
    let tier: AiLeadResult['qualityTier'] = 'WARM';
    let nextStep = 'Follow up with the lead.';
    try {
      const parsed = extractJsonPayload(result.text);
      if (Number.isFinite(Number(parsed.leadScore))) score = Number(parsed.leadScore);
      if (['HOT', 'WARM', 'COLD'].includes(parsed.qualityTier)) tier = parsed.qualityTier;
      if (typeof parsed.recommendedNextStep === 'string') nextStep = parsed.recommendedNextStep;
    } catch {
      // Unparsable answer keeps the conservative defaults above.
    }

    return { leadScore: score, qualityTier: tier, recommendedNextStep: nextStep, provider: 'local', latencyMs: Date.now() - startedAt };
  }
}
