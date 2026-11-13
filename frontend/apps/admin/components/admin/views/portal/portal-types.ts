/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Frontend Types (Rule 16 §1)
 */

export type PortalProvider = 'github' | 'cloudflare' | 'whatsapp' | 'razorpay';
export type PortalTargetType = 'cloudflare_pages' | 'nasven_vps';
export type PortalRunKind = 'DEPLOY' | 'MIGRATE' | 'BACKUP';
export type PortalRunStatus =
  | 'QUEUED'
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'SIMULATED';

export interface PortalConnection {
  id: string;
  orgId: string;
  provider: PortalProvider;
  externalId: string | null;
  scopes: string[];
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  lastVerifiedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PortalProject {
  id: string;
  orgId: string;
  name: string;
  targetType: PortalTargetType;
  repoFullName: string;
  hostingRef: string | null;
  dbRef: string | null;
  domain: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
  createdAt: string;
}

export interface PortalRun {
  id: string;
  orgId: string;
  projectId: string;
  kind: PortalRunKind;
  status: PortalRunStatus;
  simulated?: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  logRef: string | null;
  error: string | null;
  createdAt: string;
}

export interface IntegrationSummary {
  orgId: string;
  github: { configured: boolean; status?: string; externalId?: string | null };
  cloudflare: { configured: boolean; status?: string; externalId?: string | null };
  whatsapp: { configured: boolean; status?: string };
  razorpay: { configured: boolean; status?: string };
}
