/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Workers AI Provider Adapter
 * High-speed edge inference using Cloudflare REST API (@cf/meta/llama-3.1-8b-instruct).
 */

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
  // Lazy env reads (like gemini.adapter): the orchestrator singleton builds
  // adapters at import time, so constructor-time reads could miss values
  // loaded after import. Docker injects env at process start, but lazy is
  // correct in every runtime.
  private get accountId(): string {
    return process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || '';
  }
  private get apiToken(): string {
    return process.env.CLOUDFLARE_API_TOKEN?.trim() || '';
  }
  private readonly defaultModel = '@cf/meta/llama-3.1-8b-instruct';

  public async isAvailable(): Promise<boolean> {
    return Boolean(this.accountId && this.apiToken);
  }

  public async generateText(req: AiGenerateRequest): Promise<AiGenerateResult> {
    const start = Date.now();
    if (!this.accountId || !this.apiToken) {
      throw new Error('Cloudflare Workers AI credentials (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN) not configured');
    }

    const model = req.model || this.defaultModel;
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
