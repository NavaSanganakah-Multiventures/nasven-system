/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Marketplace & Extension Ecosystem Types & Interfaces
 * Rule 13 — Zero-Impact Extensible Architecture
 */

export type ExtensionCategory = 'MESSAGING' | 'TELEPHONY' | 'PAYMENTS' | 'UTILITY';
export type ExtensionProvider = 'META' | 'PLIVO' | 'ZOHO' | 'RAZORPAY';
export type CommunicationChannel = 'WHATSAPP' | 'VOICE_CALL' | 'SMS' | 'ARATTAI';
export type CommunicationDirection = 'INBOUND' | 'OUTBOUND';

export interface MarketplaceExtension {
  id: string;
  slug: string;
  name: string;
  category: ExtensionCategory;
  provider: ExtensionProvider;
  description: string;
  iconUrl?: string;
  requiredFields: string[];
  isActive: boolean;
  createdAt: string;
}

export interface InstalledExtension {
  id: string;
  orgId: string;
  extensionId: string;
  slug: string;
  name: string;
  category: ExtensionCategory;
  provider: ExtensionProvider;
  isEnabled: boolean;
  webhookSecret?: string;
  installedAt: string;
  updatedAt: string;
}

export interface SendMessagePayload {
  to: string;
  body?: string;
  templateName?: string;
  templateData?: Record<string, string>;
  mediaUrl?: string;
  leadId?: string;
}

export interface InitiateCallPayload {
  to: string;
  from?: string;
  leadId?: string;
  sayText?: string;
}

export interface CallResult {
  callUuid: string;
  status: string;
  provider: string;
  startedAt: string;
}

export interface MessageResult {
  messageId: string;
  status: string;
  provider: string;
  sentAt: string;
}

