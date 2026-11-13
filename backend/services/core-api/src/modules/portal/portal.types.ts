/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Shared Types (Rule 16)
 *
 * The public shape below is the ONLY connection shape allowed to leave the
 * API. Ciphertext, IV and key material never appear in it.
 */

export type PortalProvider = 'github' | 'cloudflare' | 'whatsapp' | 'razorpay';

export const PORTAL_PROVIDERS: readonly PortalProvider[] = [
  'github',
  'cloudflare',
  'whatsapp',
  'razorpay',
] as const;

export type PortalConnectionStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';

/** Row as stored in portal_connections (never returned to a client). */
export interface PortalConnectionRow {
  id: string;
  org_id: string;
  provider: PortalProvider;
  external_id: string | null;
  scopes: string[] | null;
  secret_ciphertext: string;
  secret_iv: string;
  key_version: number;
  status: PortalConnectionStatus;
  last_verified_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Response-safe projection: proof that a credential exists, never the credential. */
export interface PortalConnectionPublic {
  id: string;
  orgId: string;
  provider: PortalProvider;
  externalId: string | null;
  scopes: string[];
  status: PortalConnectionStatus;
  keyVersion: number;
  lastVerifiedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export function isPortalProvider(value: unknown): value is PortalProvider {
  return typeof value === 'string' && (PORTAL_PROVIDERS as readonly string[]).includes(value);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/** Strips every secret field before a row reaches an HTTP response. */
export function toPublicConnection(row: PortalConnectionRow): PortalConnectionPublic {
  return {
    id: row.id,
    orgId: row.org_id,
    provider: row.provider,
    externalId: row.external_id,
    scopes: row.scopes ?? [],
    status: row.status,
    keyVersion: row.key_version,
    lastVerifiedAt: row.last_verified_at,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

export type PortalTargetType = 'cloudflare_pages' | 'nasven_vps';
export type PortalProjectStatus = 'INITIALIZING' | 'ACTIVE' | 'FAILED' | 'ARCHIVED';

export interface PortalProjectRow {
  id: string;
  org_id: string;
  name: string;
  target_type: PortalTargetType;
  repo_full_name: string;
  hosting_ref: string | null;
  db_ref: string | null;
  domain: string;
  status: PortalProjectStatus;
  created_at: string;
}

export interface PortalProjectPublic {
  id: string;
  orgId: string;
  name: string;
  targetType: PortalTargetType;
  repoFullName: string;
  hostingRef: string | null;
  dbRef: string | null;
  domain: string;
  status: PortalProjectStatus;
  createdAt: string;
}

export interface CreateProjectInput {
  orgId: string;
  name: string;
  targetType: PortalTargetType;
  repoFullName: string;
  domain: string;
  hostingRef?: string | null;
  dbRef?: string | null;
}

export function toPublicProject(row: PortalProjectRow): PortalProjectPublic {
  return {
    id: row.id,
    orgId: row.org_id,
    name: row.name,
    targetType: row.target_type,
    repoFullName: row.repo_full_name,
    hostingRef: row.hosting_ref,
    dbRef: row.db_ref,
    domain: row.domain,
    status: row.status,
    createdAt: row.created_at,
  };
}

export type PortalRunKind = 'DEPLOY' | 'MIGRATE' | 'BACKUP';

/**
 * Lifecycle states (Rule 16 §11.2, Rule 17 §5):
 * QUEUED    — accepted, waiting for the execution plane
 * PENDING   — reserved for worker pickup
 * RUNNING   — the worker is executing steps
 * COMPLETED — only with full evidence (commit, deployment id, URL, log)
 * FAILED    — executed and failed, or refused
 * CANCELLED — stopped at a step boundary
 * SIMULATED — a trigger was recorded, but nothing was executed
 */
export type PortalRunStatus =
  | 'QUEUED'
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'SIMULATED';

export const PORTAL_RUN_KINDS: readonly PortalRunKind[] = ['DEPLOY', 'MIGRATE', 'BACKUP'] as const;

export const PORTAL_RUN_STATUSES: readonly PortalRunStatus[] = [
  'QUEUED',
  'PENDING',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
  'SIMULATED',
] as const;

export function isPortalRunKind(value: unknown): value is PortalRunKind {
  return typeof value === 'string' && (PORTAL_RUN_KINDS as readonly string[]).includes(value);
}

export function isPortalRunStatus(value: unknown): value is PortalRunStatus {
  return typeof value === 'string' && (PORTAL_RUN_STATUSES as readonly string[]).includes(value);
}

export interface PortalRunRow {
  id: string;
  org_id: string;
  project_id: string;
  kind: PortalRunKind;
  status: PortalRunStatus;
  started_at: string;
  finished_at: string | null;
  log_ref: string | null;
  error: string | null;
  created_at: string;
}

export interface PortalRunPublic {
  id: string;
  orgId: string;
  projectId: string;
  kind: PortalRunKind;
  status: PortalRunStatus;
  /** True when the record proves a trigger only — nothing was executed. */
  simulated: boolean;
  startedAt: string;
  finishedAt: string | null;
  logRef: string | null;
  error: string | null;
  createdAt: string;
}

export function toPublicRun(row: PortalRunRow): PortalRunPublic {
  return {
    id: row.id,
    orgId: row.org_id,
    projectId: row.project_id,
    kind: row.kind,
    status: row.status,
    simulated: row.status === 'SIMULATED',
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    logRef: row.log_ref,
    error: row.error,
    createdAt: row.created_at,
  };
}


