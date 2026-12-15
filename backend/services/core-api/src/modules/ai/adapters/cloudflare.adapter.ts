/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Workers AI Provider Adapter
 * High-speed edge inference using Cloudflare REST API.
 *
 * Model history (root causes of the 2026-12-13 VartaLekh AI outage): the old
 * default `@cf/meta/llama-3.1-8b-instruct` was DEPRECATED by Cloudflare on
 * 2026-05-30 (HTTP 410 / error 5028). Its replacement Gemma 4 26B returned
 * 200-but-empty text in production (probe-verified: content sits in a
 * choices[] shape the old extraction missed) and was dropped at the owner's
 * direction. Primary is now GPT-OSS 120B (Responses API, low reasoning),
 * with the llama-3.3/3.1 "-fast" fallbacks that remain active — so a future
 * deprecation degrades to the next model instead of a hard outage.
 */

/** Extract assistant text across Workers AI response shapes. */
function extractAssistantText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const root = payload as Record<string, unknown>;
  const holder = (
    root.result && typeof root.result === 'object' ? root.result : root
  ) as Record<string, unknown>;
  if (typeof holder.response === 'string') return holder.response;
  if (typeof holder.text === 'string') return holder.text;
  if (typeof holder.output_text === 'string') return holder.output_text;
  if (Array.isArray(holder.output)) {
    const parts: string[] = [];
    for (const item of holder.output as Array<Record<string, unknown>>) {
      if (Array.isArray(item?.content)) {
        for (const c of item.content as Array<Record<string, unknown>>) {
          if (typeof c?.text === 'string') parts.push(c.text);
        }
      } else if (typeof item?.text === 'string') {
        parts.push(item.text);
      }
    }
    if (parts.length) return parts.join('');
  }
  if (Array.isArray(holder.choices) && holder.choices.length) {
    const first = holder.choices[0] as Record<string, unknown>;
    const message = first?.message as Record<string, unknown> | undefined;
    if (typeof message?.content === 'string') return message.content;
    if (typeof first?.text === 'string') return first.text;
  }
  return '';
}

import { integrations } from '../../../core/config/env.integrations';
import {
  AiGenerateRequest,
  AiGenerateResult,
  AiLeadRequest,
  AiLeadResult,
  AiProviderAdapter,
  AiProviderName,
  AiReplyRequest,
  AiReplyResult,
} from './ai.interface';

export class CloudflareAiAdapter implements AiProviderAdapter {
  public readonly name: AiProviderName = 'cloudflare';
  // Config via core/config/env.integrations (Rule 18: process.env lives
  // there, not in adapters). Lazy calls: the orchestrator singleton builds
  // adapters at import time, so constructor-time reads could go stale.
  private get accountId(): string {
    return integrations.cloudflareAccountId();
  }
  private get apiToken(): string {
    return integrations.cloudflareApiToken();
  }
  // Currently-active models per Cloudflare changelogs (2026-05-08 deprecation
  // wave retired llama-3.1-8b-instruct; 2026-11-05 wave retires the non-fast
  // fp8 variant — avoid it). Primary: GPT-OSS 120B via the Responses API at
  // low reasoning effort (owner-chosen 2026-12-13; Gemma dropped after
  // prod empty-text evidence). Fallbacks are the "-fast" variants that the
  // changelogs keep active.
  private static readonly FALLBACK_MODELS = [
    '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    '@cf/meta/llama-3.1-8b-instruct-fast',
  ];

  private defaultModel(): string {
    return integrations.cloudflareAiModel() || '@cf/openai/gpt-oss-120b';
  }

  /**
   * A malformed model is a caller/config error, not a provider outage. It must
   * fail before any network call and must not fall through to fallback models
   * (which otherwise masks the bad identifier behind a 404 from the fallback).
   */
  private assertValidModel(model: string): void {
    if (!/^@[a-zA-Z0-9._/-]{1,128}$|^[a-zA-Z0-9._/-]{1,128}$/.test(model) || model.includes('..')) {
      throw new Error('Invalid Cloudflare AI model identifier');
    }
  }

  public async isAvailable(): Promise<boolean> {
    return Boolean(this.accountId && this.apiToken);
  }

  public async generateText(req: AiGenerateRequest): Promise<AiGenerateResult> {
    const start = Date.now();
    if (!this.accountId || !this.apiToken) {
      throw new Error('Cloudflare Workers AI credentials (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN) not configured');
    }

    // Model chain: explicit request model (or env/default) first, then the
    // active fallbacks. A deprecated/removed model fails fast (410/404) and
    // the next model is tried — never silently degrade to placeholder text.
    const requested = (req.model || '').trim();
    const primaryModel = requested || this.defaultModel();
    this.assertValidModel(primaryModel);
    const chain = [...new Set([primaryModel, ...CloudflareAiAdapter.FALLBACK_MODELS].filter(Boolean))];
    let lastError: Error | null = null;
    for (const model of chain) {
      try {
        const result = await this.runModel(model, req, start);
        if (!result.text?.trim()) {
          // 200-but-empty (shape drift / truncated generation): try next model
          // instead of returning empty success up the chain.
          lastError = new Error(`Cloudflare AI model ${model} returned empty text`);
          console.warn(`[CF-AI] model ${model} failed:`, lastError.message);
          continue;
        }
        return result;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        console.warn(`[CF-AI] model ${model} failed:`, lastError.message);
        // A timeout means the model is merely slow, not dead: trying the
        // next models would stack 30s attempts past edge/browser budgets
        // and surface as a misleading network error. Fail fast instead —
        // HTTP errors (410/404/5xx) still fall through to the next model.
        if (lastError.name === 'TimeoutError' || (err as { code?: string })?.code === 'ABORT_ERR') throw lastError;
        if (lastError.message === 'Invalid Cloudflare AI model identifier') throw lastError;
      }
    }
    throw lastError ?? new Error('Cloudflare AI: all configured models failed');
  }

  private async runModel(model: string, req: AiGenerateRequest, start: number): Promise<AiGenerateResult> {
    this.assertValidModel(model);
    const messages = [];
    if (req.systemInstruction) {
      messages.push({ role: 'system', content: req.systemInstruction });
    }
    messages.push({ role: 'user', content: req.prompt });

    // GPT-OSS speaks the Responses API (reasoning models): /ai/v1/responses
    // with input messages + low reasoning effort (keeps reasoning tokens
    // from eating the output budget and latency bounded). Everything else
    // keeps the classic /ai/run chat shape.
    const isGptOss = model.startsWith('@cf/openai/gpt-oss-');
    const url = isGptOss
      ? `https://api.cloudflare.com/client/v4/accounts/${this.accountId}/ai/v1/responses`
      : `https://api.cloudflare.com/client/v4/accounts/${this.accountId}/ai/run/${model}`;
    const body = isGptOss
      ? {
          model,
          input: messages,
          reasoning: { effort: 'low' },
          max_output_tokens: req.maxTokens || 1024,
        }
      : {
          messages,
          max_tokens: req.maxTokens || 1024,
          temperature: req.temperature || 0.7,
        };

    const res = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
      headers: {
        Authorization: `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Cloudflare AI API Error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const text = extractAssistantText(await res.json().catch(() => null));

    return {
      text,
      provider: 'cloudflare',
      model,
      latencyMs: Date.now() - start,
    };
  }

  public async suggestReply(req: AiReplyRequest): Promise<AiReplyResult> {
    const prompt = `Ticket: ${req.ticketSubject}\nMessage: ${req.customerMessage}\nWrite a helpful support reply:`;
    const res = await this.generateText({
      prompt,
      systemInstruction: 'You are a professional support agent for Nasven Suite.',
    });

    return {
      suggestedReply: res.text,
      confidence: 0.9,
      provider: 'cloudflare',
      latencyMs: res.latencyMs,
    };
  }

  public async analyzeLead(req: AiLeadRequest): Promise<AiLeadResult> {
    const text = `${req.notes || ''} ${req.leadText || ''}`.toLowerCase();
    let score = 55;
    if (text.includes('enterprise') || text.includes('pricing') || text.includes('immediate')) {
      score += 30;
    }

    return {
      leadScore: Math.min(score, 100),
      qualityTier: score >= 80 ? 'HOT' : score >= 60 ? 'WARM' : 'COLD',
      recommendedNextStep: score >= 80 ? 'Call prospect today.' : 'Send Nasven brochure.',
      provider: 'cloudflare',
      latencyMs: 15,
    };
  }
}
