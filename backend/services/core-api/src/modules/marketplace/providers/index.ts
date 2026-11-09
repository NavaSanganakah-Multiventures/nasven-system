/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Provider Registry & Factory
 * Rule 12 — Sub-250 Lines Modular Architecture | Rule 13 — Write Once, Serve Everywhere
 */

import { IMessagingProvider } from './messaging.interface';
import { IVoiceCallProvider } from './voice.interface';
import { WhatsAppCloudProvider } from './whatsapp-cloud.provider';
import { PlivoVoiceProvider } from './plivo-voice.provider';
import { PlivoSmsProvider } from './plivo-sms.provider';
import { ArattaiProvider } from './arattai.provider';

export class ExtensionProviderRegistry {
  private static messagingProviders = new Map<string, IMessagingProvider>([
    ['whatsapp-cloud', new WhatsAppCloudProvider()],
    ['arattai-chat', new ArattaiProvider()],
    ['plivo-voice-sms', new PlivoSmsProvider()],
  ]);

  private static voiceProviders = new Map<string, IVoiceCallProvider>([
    ['plivo-voice-sms', new PlivoVoiceProvider()],
  ]);

  public static getMessagingProvider(slug: string): IMessagingProvider | undefined {
    return this.messagingProviders.get(slug);
  }

  public static getVoiceProvider(slug: string): IVoiceCallProvider | undefined {
    return this.voiceProviders.get(slug);
  }

  public static getAllMessagingSlugs(): string[] {
    return Array.from(this.messagingProviders.keys());
  }

  public static getAllVoiceSlugs(): string[] {
    return Array.from(this.voiceProviders.keys());
  }
}
