/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Deterministic In-Memory Fallback Adapter
 * Guaranteed 100% offline availability when all cloud providers are unreachable.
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

export class DeterministicAdapter implements AiProviderAdapter {
  public readonly name: AiProviderName = 'deterministic';

  public async isAvailable(): Promise<boolean> {
    return true; // Always available
  }

  public async generateText(req: AiGenerateRequest): Promise<AiGenerateResult> {
    return {
      text: `[Nasven Deterministic Engine]: Completed query analysis for "${req.prompt.slice(0, 90)}...". Systems operational.`,
      provider: 'deterministic',
      model: 'nasven-deterministic-v1',
      latencyMs: 1,
      fallbackOccurred: true,
    };
  }

  public async suggestReply(req: AiReplyRequest): Promise<AiReplyResult> {
    return {
      suggestedReply: `Namaste! Thank you for contacting Nasven Support regarding "${req.ticketSubject}". We have received your query: "${req.customerMessage.slice(0, 80)}". Our dedicated support team is actively looking into this and will provide an update shortly.`,
      confidence: 0.88,
      provider: 'deterministic',
      latencyMs: 1,
    };
  }

  public async analyzeLead(req: AiLeadRequest): Promise<AiLeadResult> {
    const text = (req.notes || req.leadText || '').toLowerCase();
    let score = 50;
    if (text.includes('urgent') || text.includes('ready to buy') || text.includes('pricing') || text.includes('immediate')) {
      score += 35;
    }
    if (text.includes('enterprise') || text.includes('school') || text.includes('gurukul') || text.includes('multiple branches')) {
      score += 15;
    }

    return {
      leadScore: Math.min(score, 100),
      qualityTier: score >= 80 ? 'HOT' : score >= 60 ? 'WARM' : 'COLD',
      recommendedNextStep: score >= 80 ? 'Schedule immediate discovery call' : 'Send product brochure & case study',
      provider: 'deterministic',
      latencyMs: 1,
    };
  }
}
