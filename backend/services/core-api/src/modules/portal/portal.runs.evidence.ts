/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Run Evidence Rule (Rule 16 §11.2, Rule 17 §5.5)
 *
 * A run may only become COMPLETED with four pieces of evidence:
 *   1. the Git commit SHA that was built,
 *   2. the provider's own deployment identifier,
 *   3. a reachable HTTPS URL,
 *   4. a log reference.
 *
 * This module is the only place allowed to answer "is this run completable?".
 * Anything less than all four is FAILED or SIMULATED — never COMPLETED.
 */

export interface PortalRunEvidence {
  commitSha?: string | null;
  providerDeploymentId?: string | null;
  url?: string | null;
  logRef?: string | null;
}

const SHA_RE = /^[0-9a-f]{7,40}$/i;
const URL_RE = /^https:\/\/[^\s]+$/i;

/** Names of the evidence fields that are absent or malformed. */
export function missingEvidence(evidence: PortalRunEvidence): string[] {
  const missing: string[] = [];

  const sha = (evidence.commitSha || '').trim();
  if (!SHA_RE.test(sha)) missing.push('commitSha');

  const deploymentId = (evidence.providerDeploymentId || '').trim();
  if (!deploymentId) missing.push('providerDeploymentId');

  const url = (evidence.url || '').trim();
  if (!URL_RE.test(url)) missing.push('url');

  const logRef = (evidence.logRef || '').trim();
  if (!logRef) missing.push('logRef');

  return missing;
}

export function isRunCompletable(evidence: PortalRunEvidence): boolean {
  return missingEvidence(evidence).length === 0;
}

/**
 * Throws unless every evidence field is present. Call this before any UPDATE
 * that would set a run to COMPLETED.
 */
export function assertRunCompletable(evidence: PortalRunEvidence): void {
  const missing = missingEvidence(evidence);
  if (missing.length > 0) {
    throw new Error(
      `[PORTAL-RUNS] Refusing to mark a run COMPLETED without evidence — missing: ${missing.join(', ')} (Rule 16 §11.2)`
    );
  }
}
