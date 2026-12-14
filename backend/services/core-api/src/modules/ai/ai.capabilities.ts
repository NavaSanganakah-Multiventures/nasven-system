/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI provider capability report
 *
 * Answers one question for the dashboard: what can this deployment actually use
 * right now? A provider that is not provisioned reports COMING_SOON and is
 * skipped by the orchestrator — nothing is installed or pulled (Rule 08 §10).
 */

import type { AiProviderAdapter, AiProviderName } from './adapters/ai.interface';
import { integrations } from '../../core/config/env.integrations';

export type AiCapabilityState = 'AVAILABLE' | 'NOT_CONFIGURED' | 'COMING_SOON' | 'UNAVAILABLE';

export interface AiCapability {
  provider: AiProviderName;
  state: AiCapabilityState;
  model: string | null;
  /** Always false — the platform never installs or pulls a model by itself. */
  installable: false;
  note: string;
}

const isLocalEnabled = (): boolean => integrations.localAiEnabled();

const localModel = (): string => integrations.localAiModel() || 'qwen2.5:7b-instruct';

const describeLocal = async (adapter?: AiProviderAdapter): Promise<AiCapability> => {
  const enabled = isLocalEnabled();
  const baseUrl = integrations.localAiBaseUrl();
  const reachable = adapter ? await adapter.isAvailable().catch(() => false) : false;

  if (reachable) {
    return {
      provider: 'local',
      state: 'AVAILABLE',
      model: localModel(),
      installable: false,
      note: 'Rented GPU node is answering on the private mesh',
    };
  }
  if (enabled && baseUrl) {
    return {
      provider: 'local',
      state: 'UNAVAILABLE',
      model: localModel(),
      installable: false,
      note: 'Enabled but the node did not answer — check the WireGuard mesh and the node service',
    };
  }
  return {
    provider: 'local',
    state: 'COMING_SOON',
    model: null,
    installable: false,
    note: 'Rented GPU node not provisioned yet — see backend/docs/ai-providers.md',
  };
};

/** Builds the report for every registered adapter, following priorityChain order. */
export const buildCapabilities = async (
  adapters: Map<AiProviderName, AiProviderAdapter>,
  priorityChain?: AiProviderName[]
): Promise<AiCapability[]> => {
  const capabilities: AiCapability[] = [];
  const orderedProviders: AiProviderName[] = [];

  if (priorityChain && Array.isArray(priorityChain)) {
    for (const name of priorityChain) {
      if (adapters.has(name) && !orderedProviders.includes(name)) {
        orderedProviders.push(name);
      }
    }
  }

  for (const name of adapters.keys()) {
    if (!orderedProviders.includes(name)) {
      orderedProviders.push(name);
    }
  }

  for (const name of orderedProviders) {
    const adapter = adapters.get(name);
    if (!adapter) continue;

    if (name === 'deterministic') {
      capabilities.push({
        provider: name,
        state: 'AVAILABLE',
        model: null,
        installable: false,
        note: 'In-house fallback — no model, no network, always answers',
      });
      continue;
    }

    if (name === 'local') {
      capabilities.push(await describeLocal(adapter));
      continue;
    }

    const configured = await adapter.isAvailable().catch(() => false);
    capabilities.push({
      provider: name,
      state: configured ? 'AVAILABLE' : 'NOT_CONFIGURED',
      model: null,
      installable: false,
      note: configured ? 'API key configured' : 'API key missing in the VPS .env',
    });
  }

  return capabilities;
};
