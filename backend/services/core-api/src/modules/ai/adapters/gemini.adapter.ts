/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Google Gemini Provider Adapter
 * High-precision inference using @google/genai SDK (gemini-3.8-flash).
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

export class GeminiAdapter implements AiProviderAdapter {
  public readonly name: AiProviderName = 'gemini';
  private client: any = null;
  private isInitializing = false;

  private async getClient(): Promise<any | null> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    if (this.client) return this.client;

    if (this.isInitializing) {
      await new Promise((r) => setTimeout(r, 100));
      return this.client;
    }

    try {
      this.isInitializing = true;
      const { GoogleGenAI } = await import('@google/genai');
      this.client = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      return this.client;
    } catch (err: any) {
      console.warn('[GEMINI-ADAPTER] Initialization error:', err.message);
      return null;
    } finally {
      this.isInitializing = false;
    }
  }

  public async isAvailable(): Promise<boolean> {
    return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== '');
  }

  public async generateText(req: AiGenerateRequest): Promise<AiGenerateResult> {
    const start = Date.now();
    const client = await this.getClient();
    if (!client) {
      throw new Error('Gemini API key is not configured or SDK initialization failed');
    }

    const model = req.model || 'gemini-3.8-flash';
    const response = await client.models.generateContent({
      model,
      contents: req.prompt,
      config: req.systemInstruction
        ? { systemInstruction: req.systemInstruction }
        : undefined,
    });

    const text = response.text || '';
    return {
      text,
      provider: 'gemini',
      model,
      latencyMs: Date.now() - start,
    };
  }

  public async suggestReply(req: AiReplyRequest): Promise<AiReplyResult> {
    const start = Date.now();
    const client = await this.getClient();
    if (!client) {
      throw new Error('Gemini client unavailable');
    }

    const prompt = `You are a polite, helpful customer support representative for Nasven Suite (CRM, LMS, Books, Desk) by Navasanganakah Multiventures.
Ticket Subject: "${req.ticketSubject}"
Customer Query: "${req.customerMessage}"

Draft a clear, professional, respectful resolution response for the customer.`;

    const response = await client.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
    });

    return {
      suggestedReply: response.text || 'Thank you for reaching out to Nasven Support. We are investigating your request.',
      confidence: 0.95,
      provider: 'gemini',
      latencyMs: Date.now() - start,
    };
  }

  public async analyzeLead(req: AiLeadRequest): Promise<AiLeadResult> {
    const start = Date.now();
    const client = await this.getClient();
    if (!client) {
      throw new Error('Gemini client unavailable');
    }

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
      const response = await client.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(response.text || '{}');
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
