/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant Sites — publish gate. Pure function, zero imports, unit-tested alone.
 * Every compliance and billing rule about publishing lands here, in this order.
 */

export interface PublishEntitlement {
  active: boolean;
  allowsPublish: boolean;
}

export interface PublishGateInput {
  status: string;
  isVerified: boolean;
  entitlement: PublishEntitlement | null;
}

export interface PublishGateResult {
  allowed: boolean;
  code?: string;
  message?: string;
}

export function evaluatePublishGate(input: PublishGateInput): PublishGateResult {
  if (input.status === 'SUSPENDED') {
    return {
      allowed: false,
      code: 'SITE_SUSPENDED',
      message: 'This site is suspended by the platform operator.',
    };
  }
  if (!input.isVerified) {
    return {
      allowed: false,
      code: 'SITE_NOT_VERIFIED',
      message: 'Email verification is required before a site can be published.',
    };
  }
  if (!input.entitlement || !input.entitlement.active) {
    return {
      allowed: false,
      code: 'SUBSCRIPTION_REQUIRED',
      message: 'An active plan is required to publish a site.',
    };
  }
  if (!input.entitlement.allowsPublish) {
    return {
      allowed: false,
      code: 'UPGRADE_REQUIRED',
      message: 'The current plan does not include publishing. Please upgrade the plan.',
    };
  }
  return { allowed: true };
}
