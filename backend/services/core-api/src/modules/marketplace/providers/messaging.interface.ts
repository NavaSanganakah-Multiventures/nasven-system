/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Abstract Messaging Provider Interface
 * Rule 13 — Write Once, Serve Everywhere
 */

import { MessageResult, SendMessagePayload } from '../marketplace.types';

export interface IMessagingProvider {
  slug: string;
  providerName: string;
  testConnection(config: Record<string, any>): Promise<{ ok: boolean; message: string }>;
  sendMessage(config: Record<string, any>, payload: SendMessagePayload): Promise<MessageResult>;
  verifyWebhook(headers: Record<string, string>, rawBody: string, config: Record<string, any>): boolean;
  parseInboundWebhook(body: any): {
    senderPhone: string;
    messageText: string;
    messageId: string;
    timestamp: string;
  } | null;
}

