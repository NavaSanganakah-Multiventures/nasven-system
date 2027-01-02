/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Pure policy for the backend deploy-workflow allowlist (Rule 05 §4.6).
 *
 * Fail-closed: a workflow that deploys to Cloud Run, by file name or by
 * content, must be NAMED in CLOUD_RUN_DEPLOY_WORKFLOWS. Adding a name here is
 * a reviewed change that needs the matching Rule 05 §4.6 allowlist row and
 * Director approval recorded in the PR. Legacy backend Worker deploy
 * workflows stay banned. No I/O here so the policy can be tested directly.
 */

/** The only workflows allowed to deploy to Cloud Run. Keep in step with Rule 05 §4.6. */
export const CLOUD_RUN_DEPLOY_WORKFLOWS: Readonly<Record<string, string>> = {
  'deploy-core-cloud-run.yml': 'Core API, the one canonical path (Director, 2027-01-01)',
  'deploy-heavy-worker-cloud-run.yml':
    'Heavy worker service, separate identity and approval (Director, 2027-01-02; workflow file arrives in PR #977)',
};

/** Legacy backend Cloudflare Worker deploy workflow names: always banned. */
export const BANNED_BACKEND_WORKER_WORKFLOWS: readonly string[] = ['deploy-worker.yml'];

/** Mutating Cloud Run commands/actions. Read-only `gcloud run ... describe` is not a deploy. */
const CLOUD_RUN_DEPLOY_CONTENT =
  /\bgcloud\s+run\s+(deploy\b|(services|jobs)\s+(deploy|create|update|update-traffic|replace)\b)|google-github-actions\/deploy-cloudrun/;

/** Returns the violation message for one workflow, or null when it is allowed. */
export function reviewWorkflow(fileName: string, codeText: string): string | null {
  const name = fileName.toLowerCase();
  if (BANNED_BACKEND_WORKER_WORKFLOWS.includes(name)) {
    return 'Backend Worker deploy workflow exists (banned: the backend is never deployed as a Cloudflare Worker)';
  }
  if (name in CLOUD_RUN_DEPLOY_WORKFLOWS) return null;
  const nameHit = name.includes('cloud-run') || name.includes('cloudrun');
  const contentHit = CLOUD_RUN_DEPLOY_CONTENT.test(codeText);
  if (nameHit || contentHit) {
    const allowed = Object.keys(CLOUD_RUN_DEPLOY_WORKFLOWS).join(', ');
    return `Unreviewed Cloud Run deploy workflow (${nameHit ? 'name' : 'content'} match; only ${allowed} are allowed, Rule 05 §4.6)`;
  }
  return null;
}

/**
 * Cheap invariant check run by the guard on every CI run, so the existing
 * "Enforce Frontend Topology" step also proves the policy itself is intact.
 * Returns a list of broken invariants (empty when the policy behaves).
 */
export function policySelfTest(): string[] {
  const broken: string[] = [];
  const expect = (label: string, got: string | null, wantViolation: boolean): void => {
    if ((got !== null) !== wantViolation) broken.push(label);
  };
  expect('core workflow allowed', reviewWorkflow('deploy-core-cloud-run.yml', 'gcloud run deploy x'), false);
  expect('heavy worker workflow allowed', reviewWorkflow('deploy-heavy-worker-cloud-run.yml', 'gcloud run deploy x'), false);
  expect('unknown cloud-run name rejected', reviewWorkflow('deploy-other-cloud-run.yml', ''), true);
  expect('unknown cloudrun name rejected', reviewWorkflow('cloudrun.yml', ''), true);
  expect('unknown file with gcloud run deploy rejected', reviewWorkflow('ship.yml', 'run: gcloud run deploy api'), true);
  expect('unknown file with jobs update rejected', reviewWorkflow('ship.yml', 'gcloud run jobs update j'), true);
  expect('unknown file with deploy-cloudrun action rejected', reviewWorkflow('ship.yml', 'uses: google-github-actions/deploy-cloudrun@v2'), true);
  expect('read-only describe allowed', reviewWorkflow('check.yml', 'gcloud run services describe x'), false);
  expect('backend worker deploy rejected', reviewWorkflow('deploy-worker.yml', ''), true);
  expect('unrelated workflow allowed', reviewWorkflow('deploy-vps.yml', 'docker compose up'), false);
  return broken;
}
