# Centralized NASVEN secrets architecture — Director decision proposal

**Status: PLANNED / design only.** Baseline: NASVEN System main `03582cc`,
reviewed 29 December 2026. No IAM, credentials, repository secrets, billing,
workflow, server, application runtime or production change is made by this plan.
Other repositories have not been inspected or changed.

## 1. Decision in brief

Goal: maintain a credential once, give only authorized jobs access, rotate it
without editing multiple repositories, and retain a predictable small budget.

- **Lowest-friction option:** GitHub organization Actions secrets, with
  selected-repository visibility, for genuinely shared credentials. It
  minimizes changes to existing workflows and avoids adding an external vault.
  GitHub Free does not expose organization secrets/variables to private repos;
  verify the organization's plan and repository visibility first. Do not buy a
  plan or make a repository public to gain this feature.
- **Recommended long-term option, if approved:** Google Cloud Secret Manager
  as authority for explicitly migrated secrets, short-lived GitHub OIDC /
  Workload Identity Federation (WIF) per approved repository/job, direct fetch
  only where needed. No Google service-account JSON key merely for CI access.
  Use an optional, restricted one-way GitHub secret mirror only when an existing
  runtime cannot yet consume fetched values. Do not mirror by default.
- **Current authority remains unchanged:** Rules 19 and 24 specify GitHub
  repository secrets as the sole source. Organization secrets and Google
  authority both require a dedicated written rule decision before implementation.
  Neither this proposal nor its merge constitutes permission to change the
  source of truth, grant access, or provision a paid service.

## 2. What System actually does today

| Reviewed repository artifact | Observed contract |
| --- | --- |
| `rules/19-no-secrets-in-repo.md`, `rules/24-github-actions-secrets-mandatory.md` | GitHub repository secret values are authoritative; deployment targets are not sources. Rule 24's required/optional inventory is machine-read. |
| `.github/workflows/secrets-check.yml`, `secret-scan.yml` | Audit workflow secret references against inventory; scan source history; no secret values in reports. Preserve these protections. |
| `.github/workflows/deploy-vps.yml` | Main push tests and deploys the Docker backend; reads GitHub credentials; packs app env, ships DB/tunnel config and runs deployment. |
| `.github/workflows/vps-secrets-sync.yml` | Manual sync or main change to that workflow, merges values into VPS .env and recreates API, then checks local health. Not a global multi-repo vault. |
| `infrastructure/scripts/pack-app-secrets.py`, `sync-vps-env.sh` | Allowlisted env keys become base64 JSON, absent keys preserve old target values; target .env is mode 600. Base64 is encoding, NOT encryption. Current write is not atomic; multiline/env serialization and transfer redaction need explicit tests before changing it. |
| `.github/workflows/deploy-cowork.yml` | Separate Oracle LangGraph deployment and core-API linkage; deliberately shared service secret across those two authorized endpoints, not all apps. |
| `.github/workflows/secrets-sync.yml` | Legacy Worker secret sync with dry-run option; do not confuse its dry-run with a new centralized broker. Production backend is VPS per constitution. |
| `docs/secrets.md`, `docs/secrets-backup.md` | Legacy/partial notes on old Worker/host secret placement and encrypted disaster archive; some descriptions predate current topology. Rules 19/24 and present workflows govern. Reconcile documentation only after approved source change. |

Existing GitHub Actions secret values cannot be retrieved via the management
API. A separately authorized trusted Actions job can consume explicitly
selected values through its ordinary secrets context and copy them to approved
Google targets without revealing them (see initial bootstrap below). Never dump,
print, enumerate or export the entire context. If a value is unavailable to that
approved job, stop; an authorized operator can obtain it from its original
provider or perform a separately approved rotation. Distinguish initial copy,
provider replacement, authority transition, target deployment and revocation.

## 3. Proposed authority and distribution

```text
Provider/operator rotation (approved)
             |
             v
Google Secret Manager: versioned secret per access boundary
             |
      Google STS via GitHub OIDC, with short-lived identity
             |
   approved repo + approved job + immutable version manifest
             |
             +--> direct fetch in trusted deployment job --> existing runtime target
             |
             +--> exceptional scoped GitHub App mirror --> approved legacy target
```

One authority **per logical credential at a time**. During initial
GitHub-to-Google bootstrap, all copied credentials remain GitHub-authoritative.
Only after an approved per-credential transition may GCP become authoritative;
a legacy mirror is a derivative, never a second editable source. No recurring
reverse or bidirectional sync. Retain the existing source/runtime until an approved cutover is validated.
Prefer direct fetch at deploy/startup and cache only within authorized process
memory; no Secret Manager request per user/API operation.

GitHub organization secrets remain suitable for the GitHub-authority option
and pre-migration shared values only after rule approval. Select repositories
explicitly; never `all` or `private` visibility for a common credential.
Same-name repository/environment secrets can shadow organization secrets;
inventory the names and resolve shadowing before cutover (never read values).
Only scoped, genuinely shared credentials should be centralized across repos.

### Metadata-only contract (proposed, not a deployed config)

The reviewed allowlist/manifest records logical name, owner role, source choice,
environment, permitted consumer, target variable name, pinned source-version
reference, required/optional status, rotation group, rollback policy and
approval state. No values, hashes of values, private key material, real project
numbers, repository IDs or installation IDs belong in the proposal or source.
Actual target IDs must be verified at implementation time and maintained as
approved non-secret configuration with restricted editing.

Non-sensitive configuration belongs in GitHub Variables or versioned public
configuration when genuinely public: e.g. public OAuth client ID/approved
redirect URI and public product URL. WIF audience/provider/service-account
identifiers are not credentials but expose topology; only approved deployment
variables carry them, not secret payloads. Internal hosts, IP allowlists,
payment identifiers and user data stay restricted until classification proves
otherwise. Do not rename/remove currently registered Rule 24 secrets or change
runtime env names without explicit compatibility review.

### 3A. Initial GitHub → Google bootstrap (PLANNED, before authority transition)

The Director requested a one-time GitHub Actions migration workflow first:
copy approved existing GitHub secrets and classified variables into Google
Cloud **without changing or deleting any GitHub secret/variable**. GitHub
remains authoritative throughout this bootstrap. Google versions are staged
copies, not deployed inputs. This proposal is not runnable workflow code or
permission to copy values today; no scheduled, automatic or reverse sync.

- An independently approved metadata-only manifest enumerates each source
  repository ID, environment and existing logical name; immutable destination
  project/secret name, required or optional status, owner, source revision and
  authorized copy batch. No arbitrary name/target arguments, wildcard or
  cross-repository enumeration. Freeze relevant source rotations while the
  batch is approved/queued; if source metadata changed, hold for new approval.
  GitHub repository/org secrets are resolved on queue and environment secrets
  on job start, so do not claim an atomic multi-source snapshot.
- Each source repo runs its own protected, manually dispatched trusted job
  using a fixed explicit environment mapping such as the literal reference
  `${{ secrets.APPROVED_NAME }}` (placeholder, not a real secret). Only the
  allowlisted step receives the selected value. Never call `toJSON(secrets)`,
  export the whole context, use a job's `GITHUB_TOKEN` as payload, or copy repo
  credentials to a central runner. A management API can supply names/timestamps
  but cannot return existing secret contents; don't try to recover them.
- A Google administrator separately approves and pre-creates dedicated staging
  secret resources with no live consumer, exact immutable project allowlist,
  replication/retention and access isolation. Use per-repo/job protected WIF
  (section 4), and bind `roles/secretmanager.secretVersionAdder` ONLY on each
  approved existing secret. The official
  [IAM role](https://docs.cloud.google.com/secret-manager/docs/access-control)
  allows appending versions, not reading secret payloads, creating arbitrary
  secrets, changing IAM/aliases, disabling/destroying versions or deleting
  resources. No Secret Accessor permission merely to compare values.
- Separate read-only metadata preflight (authorized operator or independently
  constrained metadata identity, not a broad accessor) verifies destination
  existence, ownership/boundary and approved version state; missing, unexpected
  pre-existing contents, live-consumer target, wrong project or insufficient
  authorization fail closed. Default target is newly pre-created and empty.
  Adding a version to a nonempty target requires explicit separate approval
  confirming the prior versions and consumers are preserved.
- Dry-run uses only manifest validation and authorized metadata, no actual
  secret expressions resolved, no Google addVersion calls, no GitHub writes
  and no deploy. Synthetic tests must cover exact source/target identity,
  required missing/empty values, optional absent values, multiline/binary-safe
  transport constraints, wrong project/name/environment, changed source,
  duplicate receipt, nonempty target, deny/403, 429, timeout and partial group
  success. Never simulate dry-run by writing and then deleting.
- After separate copy authorization, required mappings must validate before
  mutation. Resolve only the approved values within the trusted job and append
  to agreed existing Google secrets over authenticated TLS without stdout,
  argv, debug traces, artifacts, caches or cross-job outputs. Do not modify any
  existing version, update aliases, rotate provider keys, dispatch workflows,
  deploy applications, delete resources or write back to GitHub. Existing
  deployments continue to use GitHub values; staged copies have no app access.
- Persist restricted metadata-only receipts per manifest revision/source and
  target/version response (run, result, timestamp; no value or value hash).
  Serialize by target and skip any previously acknowledged identical migration
  entry; changed values require a new approved source revision, not a blind
  comparison. Google addVersion is not an idempotent overwrite: on a timeout
  or ambiguous response, stop that target and reconcile version metadata and
  audit events before retrying. Do not blindly retry and create duplicates.
  Distinguish known-not-written from uncertain and already-acknowledged.
  Partial batch failures halt follow-on activity, preserve successful receipts
  and report only remaining targets. Never infer data equality from metadata.
- Treat genuinely nonsecret GitHub variables separately via an explicit
  `${{ vars.APPROVED_NAME }}` mapping or metadata-safe configuration export.
  Public values can remain in GitHub Variables or an approved Google config
  store (e.g. Parameter Manager) under a distinct config writer, not the
  secret-version-adder identity; do not bulk copy or reclassify restricted
  internal values. Parameter resources/version costs and access policies need
  their own approval. No production values appear in this design.
- Before apply, estimate active-version delta, billing-account remaining free
  allowance, approved max batch size and per-target version cap (section 5).
  Copies add billable active versions and do not equal provider rotation. If
  estimated budget/limits exceeded, hold instead of deleting prior versions.
  Retention/cleanup and authority transition remain distinct Director decisions.

## 4. Least privilege, environment separation and threat model

- Separate projects or equivalent strongly isolated IAM boundaries for
  production, staging and test. Prefer Secret Manager access grants at the
  individual secret, not a project-wide accessor/owner role.
- Give a job only `contents: read` and `id-token: write` where required, not
  globally to every workflow. Use the official Google auth mechanism pinned to
  a reviewed commit; no long-lived GCP service-account keys, plaintext
  credential exports or credentials persisted across jobs.
- Trust exact GitHub issuer/audience, numeric `repository_owner_id` and
  `repository_id`, expected ref (protected main), event allowlist
  (approved dispatch/release push only), exact expected `workflow_ref`, and
  environment claim for the protected deployment environment. If a reusable
  workflow is used, validate caller identity/ref **and** reviewed
  `job_workflow_ref`/commit; a reusable workflow alone is not a boundary.
  An environment-form subject does not by itself prove the branch.
- Use mapped immutable ID attributes with provider attribute conditions; bind
  each job/repo/environment-specific principal or dedicated service account to
  `roles/secretmanager.secretAccessor` only on its assigned secrets. If
  service-account impersonation is needed, grant Workload Identity User only
  on that account. No broad pool/project grants. Missing claims fail closed.
- Forks, Dependabot, pull requests (including pull_request_target with
  untrusted checkout), preview builds, arbitrary branch/tag, untrusted
  reusable caller and unreviewed action code receive no production authority.
  Separate compile/test jobs from the privileged deployment job. Only reviewed
  immutable deployment code, pinned actions and trusted artifacts run after
  access is granted. Protect policy/manifest/workflow changes.
- Verify GitHub plan support for deployment environments, protected branches,
  reviewer gates and no self-approval/bypass. On unsupported private-repo
  plans, do not simulate an approval with a comment or weaker WIF policy;
  hold production and use an independently enforced, Director-approved gate.
- Separate readers, rotation/provider operators, IAM administrators and mirror
  identity. A reader cannot create/destroy versions, change IAM or write GitHub
  secrets. A mirror cannot merge code or deploy. A deployment cannot modify
  the allowlist or create broader credentials.

| Threat | Required control |
| --- | --- |
| Deleted/recreated repo, renamed org, forged caller | Immutable IDs, verified issuer/audience and exact ref/job/environment predicates, deny on missing claim. |
| Compromised repo/action or fork | Per-consumer IAM, pinned/reviewed code, no PR credentials, no broad tokens; revoke affected binding and rotate exposed credentials. |
| Central vault exposure | Distinct access/rotation domains, least privilege, audit, short-lived identity, separate offline recovery root; never one all-app bundle. |
| Secret leak through logs/artifacts/args/debug | In-memory fetch, no xtrace, mask raw and transformed values before use, no outputs/artifacts/caches; protected stdin to target, redacted status only. Redaction is defense in depth, not permission to print. |
| Mistaken sync/rotation | Authoritative version pin, explicit target allowlist, dry-run, serialized approved apply, required-value preflight, health gates and prior version recovery. |
| Unauthorized spending/data access | Keep production payment, signing, database, SSH, AI spend keys scoped to their own jobs; separate budget/account access and monitoring. |

## 5. Bundling and low-cost estimates

Official Secret Manager list prices, checked 29 December 2026:
[pricing](https://cloud.google.com/secret-manager/pricing).
The monthly billing-account-wide free limits are **6 active version-location
units**, **10,000 accesses** and **3 rotation notifications**. Enabled AND
disabled versions count; destroyed versions do not. Automatic replication is
one billable location; user-managed locations multiply version units. Partial
months are prorated. Beyond free usage, one full-month version/location is
about USD 0.06, 10,000 accesses USD 0.03, and each extra notification USD 0.05.
Other projects on the same billing account consume the same free allowance.

Illustrative full-month figures assuming automatic replication and no other
account use (not an estimate of the actual NASVEN account, whose usage is
unverified):

| Scenario | Active units | Version-storage estimate |
| --- | ---: | ---: |
| Three independent credentials, current plus prior retained | 6 | USD 0 |
| Twelve independent credentials, current plus prior retained | 24 | USD 1.08 |
| Four valid same-boundary bundles, two versions each | 8 | USD 0.12 |
| Thirty independent credentials, two versions each | 60 | USD 3.24 |

Example: 12 accesses per approved run × 100 runs/month = 1,200 accesses;
50,000 total account accesses would add USD 0.12 above the free allowance.
Actual taxes, currency conversion, other GCP usage, logs/retention, Pub/Sub,
CI minutes, GitHub plan and egress cost are excluded. Recheck before provisioning.
Monitor usage; budget alerts notify, not a guaranteed cap. Never destroy a
required rollback version solely to stay within six units.

**Bundle only when every included field has exactly the same authorized
principal set, environment, lifecycle/rotation group, and incident blast
radius.** A JSON bundle is a single access-control boundary: once a job can
read it, every field is readable. A helper may validate/split fields for
convenient env mapping, but is not an IAM restriction. Prefer one credential
per secret when in doubt. Credentials with different identities (e.g. System
Razorpay vs Astrology Razorpay), independent database/auth/signing keys, release
signing, VPS SSH, OAuth provider keys and unrelated app/provider AI keys must
not be combined solely for price. Public PKCE clients require no client secret.
Rotation must account for all legitimate consumers, not auto-share values.

## 6. Optional one-way GitHub mirror (only a separately approved exception)

Prefer direct WIF fetch. If a legacy GitHub-secret input must stay intact,
central authorized migration job reads only its designated GCP source/version
and uses a dedicated GitHub App installed on explicit target repos. Request a
short-lived installation token narrowed to the selected repository and
minimal required Secrets write permission. Environment secrets use the
documented environment-specific permission when supported; avoid organization
write permission unless specifically approved for selected-repo org secrets.
No all-repository PAT, blanket App install or reusable repo token. The App
signing private key is itself a sensitive bootstrap credential: isolate it in
a separate Secret Manager resource read only by the mirror identity, rotate
under approval, never store in source/CI logs. Do not create it in the design phase.

Algorithm (planned):
1. Dry-run without reading secret contents or writing anywhere: validate
   immutable repo identities, target names, environment mapping, authorization
   and source version metadata. Report names/statuses only. A synthetic
   transport fixture proves that dry-run invokes no write operations.
2. For an exact approved manifest revision, acquire one serialized lease per
   target/environment, recheck trusted source/target identity and approved
   versions; check required values exist and shape before any target mutation.
3. Fetch pinned value in protected memory, encrypt with the target GitHub
   public key via the documented LibSodium sealed-box format, PUT only the
   named target secret. No plaintext argv/file/output, no logging encryption
   payload or access token. Record metadata-only acknowledgement.
4. GitHub's secret API cannot read values back. A PUT 201/204 confirms
   acceptance, not equality or effective running config. Store audit receipt
   (run, approved manifest/version, target name, result and timestamps in a
   restricted audit store). Retry boundedly on transient errors with backoff
   and jitter; don't retry authorization errors blindly. Idempotent same
   version retry or explicit reconciliation handles uncertain outcomes; no
   automatic deletion of unlisted secrets, no comparison by value hash.
5. Treat multi-repo writes as non-atomic: track individual successes/failures,
   stop follow-on deployment on incomplete required group, alert operator,
   retain prior valid source versions. On authorized retry reconcile only
   failed/unknown targets. Roll back by pushing previously approved source
   versions if still valid at provider, not by attempting to read GitHub.
   GitHub repository/org secret values can be captured when a run queues, so
   trigger a fresh authorized deployment only after all mirrors acknowledged.
   No autonomous dispatch or deployment by the mirror.

## 7. Deployment, rotation and rollback compatibility

- Preserve existing env contracts and target inventory. New fetch/pack adapter
  must produce a validated complete mapping for the intended job only.
  Required missing/empty/invalid payload stops BEFORE SSH/reload; optional
  absent values preserve current behavior. Explicit removal of retired
  credentials requires separate approval; never silently blank values.
- The current VPS sync writes .env and restarts API directly. Before adopting
  it for the new source, test secure transport, atomic mode-600 staged write
  and Compose-compatible serialization (multiline keys, special characters,
  exact byte retention), validation of names/limits, and fail-safe restoration.
  No values on command line, unprotected temp files, base64 logs or cross-job
  outputs. Do not change the VPS, Worker or Oracle targets in this design PR.
- Rotate using staged provider credentials where supported: issue replacement,
  pin approved new version, update all legitimate consumers, validate health
  and service-specific auth using test-only fixtures/approved smoke, then revoke
  old provider credential. Disable versions first; destroy only after approved
  retention. Rotation notifications do not themselves rotate third-party keys.
- JWT/OIDC signing and encryption keys require overlap/key-ID and decryption
  migration strategy, not generic automatic replacement (see Rules 07/24 and
  `docs/secrets-backup.md`). Portal encryption key rotation needs its dedicated
  re-encryption plan. Payment webhook/signing/SSH/Android release credentials
  need provider-specific cutover and recovery. Do not touch them in a pilot.
- Image rollback alone does not restore .env or external provider state.
  Preserve previous known-valid source-version manifest and compatible target
  config separately; no automatic schema/data rollback. Existing rollback
  work must be reviewed/verified and actual deployment authorized before
  production vault cutover. A GCP or GitHub outage blocks new deployment rather
  than leaking credentials or overwriting last working target; running services
  retain their last approved configuration.
- Enable Secret Manager Data Access audit logs (AccessSecretVersion), monitor
  denied/auth changes and GitHub App writes; retain only allowed metadata with
  approved access/retention/budget. Existing secret scanning continues.
  Incident response revokes repo/job trust, rotates only affected credentials,
  reconciles mirrors and reviews audit history; never exports secret values.

## 8. Staged implementation and acceptance gates (all PLANNED)

| Phase | Deliverable / evidence required before progressing |
| --- | --- |
| A. Policy decision | Director approves one-time staged GitHub → Google bootstrap while GitHub remains authority, explicitly reviews Rules 19/24 implications in dedicated rules PR, exact target/source allowlist and audit inventory; confirm plan, billing, project/data residency and recovery ownership. Future GCP authority requires a separate decision. |
| B. Design contract and isolated fixtures | Metadata-only manifest/schema and validation; dependency/action pinning; synthetic WIF claim fixtures reject wrong IDs, fork/branch/tag/event/env/workflow/audience and missing claims. Dry-run test has no value access/write/deploy. Secret-scan, fail-closed required/optional checks, no values in logs/args/artifacts (including transformed/multiline). |
| C. Approved disposable bootstrap pilot | One low-risk synthetic GitHub fixture, pre-created nonproduction Google target, scoped WIF Secret Version Adder only; exercise dry-run/apply, negative permissions, duplicate/timeout/partial receipts and cost limits. No real secret copy or deployment. A limited live one-time copy requires separate approval; GitHub remains authoritative. |
| D. Legacy adapter or mirror (if needed) | Separate PRs/test fixtures: exact version pin, scoped App per-target validation, sealed-box fixture, 403/429/5xx/timeout, partial multi-target write, retry/replay, mismatch/shadowing, permission-denied and no-op dry-run, no actual sync until explicit approval. |
| E. Approved single-consumer authority transition | Review exact staged copy and dedicated source-of-truth rule change; backward-compatible tested target serializer, known-good prior credential/version and rollback rehearsal; health plus service-specific validation; separate written Director rollout approval. No broad rollout, no unapproved reverse sync. |
| F. Controlled expansion | One credential group/repo at a time with owner approval, audit receipts, verified access/rotation/rollback and cost monitoring. Decommission old paths only when no consumers remain and Rule24 audit updated. |

**Decisions still reserved for Director:** exact initial copy batch and pre-created
Google destination permission/cost; future source-of-truth/rule amendment;
approved GCP project/billing and budget; allowed repository/job identities and
cross-repository owners; whether GitHub plan supports necessary gates; which
specific credential groups and provider rotations; whether a mirror/App
credential is required; production cutover, rollback, retention and revocation.
No actual credentials, IAM, billing setup or other-repository work is authorized
by this plan.

## Official references (checked 29 December 2026)

- [GitHub organization/repository/environment secrets and plan limitations](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)
- [GitHub secrets precedence and timing](https://docs.github.com/en/actions/reference/security/secrets)
- [GitHub OIDC claims and trust](https://docs.github.com/en/actions/reference/security/oidc)
- [GitHub deployment environment gate availability](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)
- [GitHub Actions secret API permissions/encryption](https://docs.github.com/en/rest/actions/secrets)
- [GitHub App installation token scope](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)
- [Google Workload Identity Federation for deployment pipelines](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)
- [Google Secret Version Adder and IAM roles](https://docs.cloud.google.com/secret-manager/docs/access-control)
- [Google Secret Manager add version](https://docs.cloud.google.com/secret-manager/docs/add-secret-version)
- [Google Parameter Manager overview](https://docs.cloud.google.com/secret-manager/parameter-manager/docs/overview)
- [Google Secret Manager best practices](https://docs.cloud.google.com/secret-manager/docs/best-practices)
- [Google Secret Manager audit logging](https://docs.cloud.google.com/secret-manager/docs/audit-logging)
- [Google Secret Manager pricing](https://cloud.google.com/secret-manager/pricing)
