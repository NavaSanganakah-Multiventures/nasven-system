/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Abstract Voice & Telephony Provider Interface
 * Rule 13 — Write Once, Serve Everywhere
 */

import { CallResult, InitiateCallPayload } from '../marketplace.types';

export interface IVoiceCallProvider {
  slug: string;
  providerName: string;
  testConnection(config: Record<string, any>): Promise<{ ok: boolean; message: string }>;
  makeCall(config: Record<string, any>, payload: InitiateCallPayload): Promise<CallResult>;
  getCallStatus(config: Record<string, any>, callUuid: string): Promise<{ status: string; duration: number }>;
  generateAnswerXml(sayText: string): string;
  verifyWebhook(headers: Record<string, string>, rawBody: string, config: Record<string, any>): boolean;
}

