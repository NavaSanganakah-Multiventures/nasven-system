/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Catalyst AI / Zia Adapter
 * FAIL-CLOSED STUB: no real Catalyst/QuickML call exists yet, so this adapter
 * is never available and never returns a simulated answer. The real adapter
 * (behind AI_QUICKML_ENABLED, with eval and a hard cost cap) is a later PR.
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

export const CATALYST_NOT_IMPLEMENTED =
  'Catalyst AI is NOT_CONFIGURED: no real QuickML client is implemented (fail-closed)';

export class CatalystAiAdapter implements AiProviderAdapter {
  public readonly name: AiProviderName = 'catalyst';

  /**
   * Credentials or an AppSail port do not make this available: there is no
   * client to call. Stays false until a real, flag-guarded adapter replaces it.
   */
  public async isAvailable(): Promise<boolean> {
    return false;
  }

  public async generateText(_req: AiGenerateRequest): Promise<AiGenerateResult> {
    throw new Error(CATALYST_NOT_IMPLEMENTED);
  }

  public async suggestReply(_req: AiReplyRequest): Promise<AiReplyResult> {
    throw new Error(CATALYST_NOT_IMPLEMENTED);
  }

  public async analyzeLead(_req: AiLeadRequest): Promise<AiLeadResult> {
    throw new Error(CATALYST_NOT_IMPLEMENTED);
  }
}
