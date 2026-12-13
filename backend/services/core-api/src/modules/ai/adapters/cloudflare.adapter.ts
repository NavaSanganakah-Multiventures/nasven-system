/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Workers AI Provider Adapter
 * High-speed edge inference using Cloudflare REST API.
 *
 * Model history (root cause of the 2026-12-13 VartaLekh AI outage): the old
 * default `@cf/meta/llama-3.1-8b-instruct` was DEPRECATED by Cloudflare on
 * 2026-05-30 — every call fails (HTTP 410 / error 5028). The adapter now
 * walks a small chain of currently-active models (env override first) so a
 * future deprecation degrades to the next model instead of a hard outage.
 */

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
  // fp8 variant — avoid it). Primary: Gemma 4 26B MoE (recommended multilingual
  // replacement, efficient active params). Fallbacks stay active per the same
  // changelogs ("-fast variants remain active").
  private static readonly FALLBACK_MODELS = [
    '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    '@cf/meta/llama-3.1-8b-instruct-fast',
  ];

  private defaultModel(): string {
    return integrations.cloudflareAiModel() || '@cf/google/gemma-4-26b-a4b-it';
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
    const chain = [...new Set([requested || this.defaultModel(), ...CloudflareAiAdapter.FALLBACK_MODELS].filter(Boolean))];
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
      }
    }
    throw lastError ?? new Error('Cloudflare AI: all configured models failed');
  }

  private async runModel(model: string, req: AiGenerateRequest, start: number): Promise<AiGenerateResult> {
    if (!/^@[a-zA-Z0-9._/-]{1,128}$|^[a-zA-Z0-9._/-]{1,128}$/.test(model) || model.includes('..')) {
      throw new Error('Invalid Cloudflare AI model identifier');
    }
    const url = `https://api.cloudflare.com/client/v4/accounts/${this.accountId}/ai/run/${model}`;

    const messages = [];
    if (req.systemInstruction) {
      messages.push({ role: 'system', content: req.systemInstruction });
    }
    messages.push({ role: 'user', content: req.prompt });

    const res = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
      headers: {
        Authorization: `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages,
        max_tokens: req.maxTokens || 1024,
        temperature: req.temperature || 0.7,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Cloudflare AI API Error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as {
      result?: { response?: string; text?: string };
    };
    const text = data?.result?.response || data?.result?.text || '';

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
