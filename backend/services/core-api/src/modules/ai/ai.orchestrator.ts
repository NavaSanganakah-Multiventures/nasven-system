/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central AI Orchestrator & Fallback Dispatcher
 * Dynamically routes requests across Catalyst, Gemini, Cloudflare, and Deterministic engines.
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
} from './adapters/ai.interface';
import { GeminiAdapter } from './adapters/gemini.adapter';
import { CloudflareAiAdapter } from './adapters/cloudflare.adapter';
import { CatalystAiAdapter } from './adapters/catalyst.adapter';
import { DeterministicAdapter } from './adapters/deterministic.adapter';
import { LocalAdapter } from './adapters/local.adapter';
import { buildCapabilities, type AiCapability, type AiCapabilityState } from './ai.capabilities';

// Re-exported so callers keep one import site for the capability contract.
export type { AiCapability, AiCapabilityState };

export interface AiGatewayConfig {
  defaultProvider: 'auto' | AiProviderName;
  priorityChain: AiProviderName[];
  catalystDailyQuotaLimit: number;
  catalystCurrentUsage: number;
  lastQuotaResetDate: string;
}

export class AiOrchestrator {
  private static instance: AiOrchestrator;
  private adapters: Map<AiProviderName, AiProviderAdapter> = new Map();

  private config: AiGatewayConfig = {
    defaultProvider: 'auto',
    // Direct-first (owner decision 2026-12-13): Workers AI and Gemini are
    // called over their plain REST APIs — no AI-gateway intermediary. Zoho
    // Catalyst is demoted to a late fallback (unconfigured today = skipped);
    // 'local' stays before deterministic (skipped until LOCAL_AI_ENABLED).
    priorityChain: ['cloudflare', 'gemini', 'local', 'catalyst', 'deterministic'],
    catalystDailyQuotaLimit: 500,
    catalystCurrentUsage: 0,
    lastQuotaResetDate: new Date().toISOString().split('T')[0],
  };

  private constructor() {
    this.adapters.set('gemini', new GeminiAdapter());
    this.adapters.set('cloudflare', new CloudflareAiAdapter());
    this.adapters.set('catalyst', new CatalystAiAdapter());
    this.adapters.set('local', new LocalAdapter());
    this.adapters.set('deterministic', new DeterministicAdapter());
  }

  public static getInstance(): AiOrchestrator {
    if (!AiOrchestrator.instance) {
      AiOrchestrator.instance = new AiOrchestrator();
    }
    return AiOrchestrator.instance;
  }

  private resetDailyQuotaIfNewDay(): void {
    const today = new Date().toISOString().split('T')[0];
    if (this.config.lastQuotaResetDate !== today) {
      this.config.lastQuotaResetDate = today;
      this.config.catalystCurrentUsage = 0;
    }
  }

  /** What this deployment can actually use right now (dashboard badge). */
  public async getCapabilities(): Promise<AiCapability[]> {
    return buildCapabilities(this.adapters, this.config.priorityChain);
  }

  public getConfig(): AiGatewayConfig {
    this.resetDailyQuotaIfNewDay();
    return { ...this.config };
  }

  public updateConfig(partial: Partial<AiGatewayConfig>): AiGatewayConfig {
    this.resetDailyQuotaIfNewDay();
    if (partial.defaultProvider) {
      this.config.defaultProvider = partial.defaultProvider;
    }
    if (partial.priorityChain && Array.isArray(partial.priorityChain)) {
      this.config.priorityChain = partial.priorityChain;
      if (!this.config.priorityChain.includes('deterministic')) {
        this.config.priorityChain.push('deterministic');
      }
    }
    if (typeof partial.catalystDailyQuotaLimit === 'number') {
      this.config.catalystDailyQuotaLimit = partial.catalystDailyQuotaLimit;
    }
    return this.getConfig();
  }

  private getEffectiveChain(requestedProvider?: string): AiProviderName[] {
    this.resetDailyQuotaIfNewDay();

    if (requestedProvider && requestedProvider !== 'auto' && this.adapters.has(requestedProvider as AiProviderName)) {
      const specific = requestedProvider as AiProviderName;
      const rest = this.config.priorityChain.filter((p) => p !== specific);
      return [specific, ...rest];
    }

    if (this.config.defaultProvider !== 'auto' && this.adapters.has(this.config.defaultProvider as AiProviderName)) {
      const pref = this.config.defaultProvider as AiProviderName;
      const rest = this.config.priorityChain.filter((p) => p !== pref);
      return [pref, ...rest];
    }

    return [...this.config.priorityChain];
  }

  /**
   * Universal text generation with transparent failover chain.
   */
  public async generateText(originalReq: AiGenerateRequest, requestedProvider?: string): Promise<AiGenerateResult> {
    // Defense-in-depth bounds for every caller (audit 2026-12-13): no adapter
    // may receive an unbounded prompt or token request on platform keys.
    const req: AiGenerateRequest = {
      ...originalReq,
      prompt: String(originalReq.prompt || '').slice(0, 8000),
      maxTokens:
        typeof originalReq.maxTokens === 'number' && Number.isFinite(originalReq.maxTokens)
          ? Math.min(Math.max(Math.floor(originalReq.maxTokens), 1), 4096)
          : 1024,
      temperature:
        typeof originalReq.temperature === 'number' && Number.isFinite(originalReq.temperature)
          ? Math.min(Math.max(originalReq.temperature, 0), 2)
          : originalReq.temperature,
    };
    const chain = this.getEffectiveChain(requestedProvider);
    let lastError: Error | null = null;
    let attemptedProviders: string[] = [];

    for (const providerName of chain) {
      // Check Catalyst quota limit
      if (providerName === 'catalyst') {
        if (this.config.catalystCurrentUsage >= this.config.catalystDailyQuotaLimit) {
          console.warn('[AI-ORCHESTRATOR] Catalyst daily free quota exhausted. Auto-bypassing to next provider.');
          continue;
        }
      }

      const adapter = this.adapters.get(providerName);
      if (!adapter) continue;

      try {
        const isAvail = await adapter.isAvailable();
        if (!isAvail && providerName !== 'deterministic') {
          continue;
        }

        attemptedProviders.push(providerName);
        const result = await adapter.generateText(req);

        if (providerName === 'catalyst') {
          this.config.catalystCurrentUsage++;
        }

        if (attemptedProviders.length > 1) {
          result.fallbackOccurred = true;
        }
        return result;
      } catch (err: any) {
        lastError = err;
        console.warn(`[AI-ORCHESTRATOR] Provider ${providerName} failed:`, err.message);
      }
    }

    // Failsafe in-memory deterministic fallback
    const fallback = this.adapters.get('deterministic')!;
    const res = await fallback.generateText(req);
    res.fallbackOccurred = true;
    return res;
  }

  /**
   * Customer support auto-reply generation with failover.
   */
  public async suggestReply(req: AiReplyRequest, requestedProvider?: string): Promise<AiReplyResult> {
    const chain = this.getEffectiveChain(requestedProvider);

    for (const providerName of chain) {
      if (providerName === 'catalyst' && this.config.catalystCurrentUsage >= this.config.catalystDailyQuotaLimit) {
        continue;
      }

      const adapter = this.adapters.get(providerName);
      if (!adapter) continue;

      try {
        const isAvail = await adapter.isAvailable();
        if (!isAvail && providerName !== 'deterministic') continue;

        const result = await adapter.suggestReply(req);
        if (providerName === 'catalyst') this.config.catalystCurrentUsage++;
        return result;
      } catch (err: any) {
        console.warn(`[AI-ORCHESTRATOR] SuggestReply failed for ${providerName}:`, err.message);
      }
    }

    const fallback = this.adapters.get('deterministic')!;
    return fallback.suggestReply(req);
  }

  /**
   * Lead analysis and scoring with failover.
   */
  public async analyzeLead(req: AiLeadRequest, requestedProvider?: string): Promise<AiLeadResult> {
    const chain = this.getEffectiveChain(requestedProvider);

    for (const providerName of chain) {
      if (providerName === 'catalyst' && this.config.catalystCurrentUsage >= this.config.catalystDailyQuotaLimit) {
        continue;
      }

      const adapter = this.adapters.get(providerName);
      if (!adapter) continue;

      try {
        const isAvail = await adapter.isAvailable();
        if (!isAvail && providerName !== 'deterministic') continue;

        const result = await adapter.analyzeLead(req);
        if (providerName === 'catalyst') this.config.catalystCurrentUsage++;
        return result;
      } catch (err: any) {
        console.warn(`[AI-ORCHESTRATOR] AnalyzeLead failed for ${providerName}:`, err.message);
      }
    }

    const fallback = this.adapters.get('deterministic')!;
    return fallback.analyzeLead(req);
  }
}

export const aiOrchestrator = AiOrchestrator.getInstance();
