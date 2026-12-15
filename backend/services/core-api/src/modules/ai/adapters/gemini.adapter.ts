/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Google Gemini Provider Adapter (Pure REST Engine - Zero Third-Party SDK)
 * Uses native fetch() to eliminate proprietary package dependencies.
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
import { integrations } from '../../../core/config/env.integrations';

export class GeminiAdapter implements AiProviderAdapter {
  public readonly name: AiProviderName = 'gemini';

  public async isAvailable(): Promise<boolean> {
    return Boolean(integrations.geminiApiKey());
  }

  private async callGeminiRest(model: string, contents: string, systemInstruction?: string): Promise<string> {
    const apiKey = integrations.geminiApiKey();
    if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');
    if (!/^[a-zA-Z0-9._-]{1,128}$/.test(model) || model.includes('..')) {
      throw new Error('Invalid Gemini model identifier');
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`;
    const payload: any = {
      contents: [{ parts: [{ text: contents }] }],
    };
    if (systemInstruction) {
      payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }

    const res = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini REST API error (${res.status}): ${errText}`);
    }

    const data: any = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  public async generateText(req: AiGenerateRequest): Promise<AiGenerateResult> {
    const start = Date.now();
    const model = req.model || 'gemini-2.5-flash';
    const text = await this.callGeminiRest(model, req.prompt, req.systemInstruction);

    return {
      text,
      provider: 'gemini',
      model,
      latencyMs: Date.now() - start,
    };
  }

  public async suggestReply(req: AiReplyRequest): Promise<AiReplyResult> {
    const start = Date.now();
    const prompt = `You are a polite, helpful customer support representative for Nasven Suite (CRM, LMS, Books, Desk) by Navasanganakah Multiventures.
Ticket Subject: "${req.ticketSubject}"
Customer Query: "${req.customerMessage}"

Draft a clear, professional, respectful resolution response for the customer.`;

    const text = await this.callGeminiRest('gemini-2.5-flash', prompt);

    return {
      suggestedReply: text || 'Thank you for reaching out to Nasven Support. We are investigating your request.',
      confidence: 0.95,
      provider: 'gemini',
      latencyMs: Date.now() - start,
    };
  }

  public async analyzeLead(req: AiLeadRequest): Promise<AiLeadResult> {
    const start = Date.now();
    const leadInfo = `${req.notes || ''} ${req.leadText || ''}`.trim();
    const prompt = `Analyze this business lead for an Indian enterprise software suite (CRM, Gurukul/School LMS, Accounting Books):
"${leadInfo}"

Provide analysis in raw JSON with exact keys:
{
  "leadScore": (number between 1 and 100),
  "qualityTier": ("HOT" or "WARM" or "COLD"),
  "recommendedNextStep": ("concise action string")
}`;

    try {
      const text = await this.callGeminiRest('gemini-2.5-flash', prompt);
      const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        leadScore: Number(parsed.leadScore) || 60,
        qualityTier: (parsed.qualityTier as 'HOT' | 'WARM' | 'COLD') || 'WARM',
        recommendedNextStep: parsed.recommendedNextStep || 'Follow up with product demo.',
        provider: 'gemini',
        latencyMs: Date.now() - start,
      };
    } catch {
      return {
        leadScore: 70,
        qualityTier: 'WARM',
        recommendedNextStep: 'Schedule qualification call.',
        provider: 'gemini',
        latencyMs: Date.now() - start,
      };
    }
  }
}
