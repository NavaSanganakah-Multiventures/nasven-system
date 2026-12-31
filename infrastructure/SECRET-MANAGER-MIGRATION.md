# Google Secret Manager migration for NASVEN System

**PLANNED** · Scope: credential delivery to the existing VPS Docker services.
No Google resources, IAM bindings, credentials or production routes change with
this document. Start with the registration service in [PR #924](https://github.com/NavaSanganakah-Multiventures/nasven-system/pull/924).
Keep [the Account change](https://github.com/NavaSanganakah-Multiventures/nasven-system/pull/925)
in draft until staging passes. No hosting, DNS or database migration is needed.

## What we verified

The reference is the private [nasven-pururupa tree](https://github.com/NavaSanganakah-Multiventures/nasven-pururupa/tree/0e9650be9ce889e79438d339d8cb72be078f09c7).
Repository declarations are evidence of the design. Verify actual IAM and
resource ownership in Google Cloud before provisioning.

| Pururupa source at the linked revision | NASVEN System decision |
| --- | --- |
| `RULES/SERVICE_AND_SECURITY_RULES.md` identifies the central `nasven` project and `github-pool`. | Verify that hub and reuse its federation infrastructure where approved. Isolate this repository's Google identities, trust conditions and secret names. |
| `.github/workflows/sync-github-vars.yml` uses manual dispatch, Director confirmation, a production environment, dry run by default and an explicit allowlist. It reads `pururupa-github-vars` with short-lived credentials. | Keep the same review model. Separate public settings from credentials. No write token is needed when the consuming job reads its configuration directly. |
| `lib/server-secrets.ts` and its tests prefer direct environment values, then validated entries in `PURURUPA_SECRETS_JSON`. | Preserve the API's existing environment names. Use an explicit source per name. Never let an old VPS value silently override a migrated secret. |
| `.github/workflows/worker-deploy.yml` and `firebase-deploy.yml` use Google Workload Identity Federation (WIF). | Exchange GitHub OIDC for short-lived credentials in an approved delivery job. Keep the current [VPS deployment](DEPLOYMENT-PORTABILITY.md). |

Two separate Pururupa JSON objects serve different purposes. A GitHub Variables
sync must never read the server bundle. Do not copy Pururupa values, its
Firebase project fallback, or its service account into NASVEN System.

## Current delivery and proposed ownership

[Rule 24](../rules/24-github-actions-secrets-mandatory.md) currently makes
GitHub repository secrets authoritative. [Rule 07](../rules/07-secrets-and-env.md)
and [Rule 19](../rules/19-no-secrets-in-repo.md) reinforce this. Before the first
live transfer, approve a policy PR updating all three rules, Rule 00 and the
audit together. Record every name, service, environment, source, consuming job,
version, owner and rollback version. One active source per name per environment.

| Consumer | Current input | Planned transition |
| --- | --- | --- |
| Core API registration | New v2 settings, no established production binding | Pilot one dedicated Turnstile secret plus public configuration. |
| VPS application pack | [Deploy](../.github/workflows/deploy-vps.yml) and [sync](../.github/workflows/vps-secrets-sync.yml) call the [packer](scripts/pack-app-secrets.py). | Migrate smaller integrations first. Update both writers together. Never silently skip a required migrated name. |
| Database and tunnel | The VPS deployment handles these separately from the application pack. | Keep existing delivery until dedicated connectivity and rollback tests pass. Preserve the `NEON_DATABASE_URL` to `DATABASE_URL` mapping. |
| Signing, session, encryption and shared worker keys | GitHub and their current delivery workflows | Migrate last. Preserve bytes during transfer. Plan coordinated consumer cutovers, session continuity and decryption checks separately from key rotation. |
| CI bootstrap, SSH, signing and other hosts | Current Rule 24 inventory and per-service workflows | Keep separately scoped. A Core API reader must never gain these privileges. |

Bundle only values with identical readers, rotation schedules and rollback needs.
One JSON secret consumes fewer versions but grants access to every field and
rotates them together. Estimate active versions, replicas, access operations
and retention costs before cutover. Do not assume a zero bill.

## Turnstile pilot

Create separate Managed widgets for staging and production. Confirm the exact
Account hostname in each environment. Use a fixed mapping in reviewed code.
Proposed resource IDs below are names only. Check for an existing approved
binding before creating anything. Use a separate staging prefix.

| API input | Proposed production location | Exposure |
| --- | --- | --- |
| `TURNSTILE_SECRET_KEY` | Secret Manager secret `nasven-system-prod-turnstile-secret-key`, explicit numeric version | Core API only. Never return to the browser or put in GitHub Variables. |
| `TURNSTILE_SITE_KEY` | Public configuration, field `ACCOUNT_WIDGET_SITE_ID` | Pass to the API as the original environment name. The configuration endpoint returns this value only. |
| `TURNSTILE_HOSTNAMES` | Public configuration, field `TURNSTILE_HOSTNAMES` | Exact approved hosts, starting with `account.nasven.com` for production. No wildcard, scheme, port or preview origin. |

The public fields can live in the protected GitHub environment or a separate
`nasven-system-prod-github-vars` JSON object. Choose one source. For a JSON sync,
allow only the two public fields above, validate string types and host membership
before writing anything, and reject unknown fields. Preserve the public site ID
as a distinct value from the confidential key. No Cloudflare account API token
is needed for runtime verification.

## Access and release sequence

1. **Inventory and bootstrap.** Confirm project ownership and allowed repository
   IDs. Set non-secret bootstrap variables `GCP_SECRETS_PROJECT_ID`,
   `GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_SECRETS_SERVICE_ACCOUNT` outside
   the synced JSON. Derive the provider resource name from the approved hub.
   No downloaded service-account key. The historical [Track A scripts](cloud-run/README.md)
   are not a production bootstrap.
2. **Constrain trust.** Grant `roles/iam.workloadIdentityUser` on the dedicated
   account only to the intended repository principal. Require the expected
   repository and owner IDs, main ref, protected environment and approved workflow
   identity in federation and job conditions. Do not broaden an existing shared
   provider. Separate staging from production. Allow only the delivery job
   `id-token: write` and `contents: read`. No OIDC delivery in PR jobs.
3. **Constrain reads.** Grant `roles/secretmanager.secretAccessor` on that
   environment's Turnstile secret only to the deployment reader. Give any
   variable-sync account access only to its public JSON. Keep provisioning and
   rotation rights separate. A write-enabled GitHub token is only needed for
   an approved variable sync, scoped to the target repository and variable type.
4. **Implement and dry-run.** Pin actions by commit. Use manual dispatch,
   protected environment approval and a concurrency lock. Validate the entire
   mapping before writing. Dry runs report names, versions and pass/fail only.
   Do not print response bodies, lengths, decoded JSON or tokens. Fail on missing,
   malformed, disabled or inaccessible versions. Ensure no changes on failure.
5. **Deliver to staging.** Retrieve the selected version inside the trusted job.
   Mask sensitive values immediately. Transport over authenticated SSH, never
   through artifacts, caches or command arguments. Update the restricted VPS
   environment atomically, recreate the API and verify readiness. Do not
   transmit the Google credential to the VPS. Base64 is not encryption.
6. **Verify and promote.** Run the checks below. Record the release SHA and
   numeric secret version. Promote only after explicit approval. Recheck on a
   fresh container and through the next normal sync. Do not copy staging values
   into production. Retire the former source only after the rollback window.
7. **Rotate and recover.** Test a new version in staging and pin it on rollout.
   If health or verification fails, restore the previous known-good version and
   matching app configuration, restart and retest. If the vendor revoked the
   old credential, issue a replacement instead. Disable superseded versions
   after verification. Destroy only after reviewed retention and recovery checks.
   Revoke exposed credentials immediately under Rule 19.

## Acceptance checks before activation

- The [Rule 24 audit](../.github/workflows/secrets-check.yml) still validates
  GitHub references. Extend it with a separate name-only source manifest before
  removing any Required entry. PR tests use synthetic data. A privileged check
  must verify the selected version and authorized read without logging values.
- Prove the staging reader cannot access production or unrelated secrets.
  Confirm denial for a PR, unexpected branch and wrong repository. Confirm that
  dry runs, invalid JSON and unavailable secrets leave the running service intact.
- Check API health, the public config response, successful staging signup and
  email verification. Reject missing, expired, reused, wrong-host and wrong-action
  tokens. The legacy v1 paths remain separate until the proposed API lifecycle policy (PR #918) is approved and implemented.
- Inspect deployment logs, job summaries, artifacts and frontend bundles for
  inappropriate disclosure. Review Secret Manager Data Access audit logs and
  alert routing. Rehearse rollback before enabling the production writer.

### Existing registration widget — production delivery (PARTIAL)

The production VPS packer pairs public widget ID `0x4AAAAAAHLPA7PoMtIfak3-` with
`account.nasven.com`. Optional repository variables `ACCOUNT_WIDGET_SITE_ID` and
`TURNSTILE_HOSTNAMES` must match this pair if present. For public configuration
sync, the SHA-256 pin of the site ID without newline is
`d760f87f08b375349f5050d76ebc5e9b22b8c5cc50865a04bb3942df1e781143`.

Until the separate credential migration is approved, provision the matching
`TURNSTILE_SECRET_KEY` directly in GitHub Actions secrets under Rule 24.
No public variable holds the secret. The manual VPS workflows pack the three
settings together only when the secret is provided. Omission preserves the
previous server configuration. Removing a GitHub secret does not revoke it.
Rotate a compromised key at Cloudflare and repeat approved delivery.
The Docker stack masks the credential on the worker, migration and tunnel
services. Protect the host environment file as a credential store.

Before releasing the Account client, verify the widget hostname in Cloudflare,
confirm GET /api/v2/auth/registration-config returns only the intended public
site key in data, and exercise an approved test signup with action `register`.
A replay must return 403 before account creation. Use separate staging credentials
for staging. v1 remains available to existing clients. The local delivery and
Siteverify tests use fixtures and cannot establish live Cloudflare acceptance.
