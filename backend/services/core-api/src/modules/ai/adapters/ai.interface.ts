/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Core AI Provider Interface & Types
 * Unified contract for multi-cloud AI orchestration (Catalyst, Gemini, Cloudflare).
 */

export type AiProviderName = 'catalyst' | 'gemini' | 'cloudflare' | 'local' | 'deterministic';

export interface AiGenerateRequest {
  prompt: string;
  systemInstruction?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  /**
   * Authenticated caller, set only by the HTTP controller. Metered providers
   * (QuickML) refuse requests without it, so internal callers never spend it.
   */
  caller?: { userId: string; orgId?: string };
}

export interface AiGenerateResult {
  text: string;
  provider: AiProviderName;
  model: string;
  latencyMs: number;
  tokensUsed?: number;
  fallbackOccurred?: boolean;
}

export interface AiReplyRequest {
  ticketSubject: string;
  customerMessage: string;
}

export interface AiReplyResult {
  suggestedReply: string;
  confidence: number;
  provider: AiProviderName;
  latencyMs: number;
}

export interface AiLeadRequest {
  notes?: string;
  leadText?: string;
}

export interface AiLeadResult {
  leadScore: number;
  qualityTier: 'HOT' | 'WARM' | 'COLD';
  recommendedNextStep: string;
  provider: AiProviderName;
  latencyMs: number;
}

export interface AiProviderAdapter {
  readonly name: AiProviderName;
  isAvailable(): Promise<boolean>;
  generateText(req: AiGenerateRequest): Promise<AiGenerateResult>;
  suggestReply(req: AiReplyRequest): Promise<AiReplyResult>;
  analyzeLead(req: AiLeadRequest): Promise<AiLeadResult>;
}
