# NASVEN System public configuration sync

PARTIAL until a live dry run and read-back are verified. The manual workflow copies only two public values from a pinned Google Secret Manager version into repository Actions variables. It cannot install backend credentials or deploy. No changes to Pururupa.

## Bootstrap

1. In Google project `nasven` create `nasven-system-vars@nasven.iam.gserviceaccount.com`. Grant `roles/secretmanager.secretAccessor` on **nasven-system-prod-github-vars only**. Store this JSON with the real public Cloudflare widget ID substituted.

```json
{
  "ACCOUNT_WIDGET_SITE_ID": "<public Turnstile site key>",
  "TURNSTILE_HOSTNAMES": "account.nasven.com"
}
```

2. Use a dedicated production workload identity pool/provider with GitHub OIDC issuer and default provider audience. Map `google.subject=assertion.sub` and `attribute.repository_id=assertion.repository_id`. Require the following condition. Bind only this pool's repository ID principal set to `roles/iam.workloadIdentityUser` on the vars account. No downloaded keys.

```
assertion.repository_owner_id == '287885080' &&
assertion.repository_id == '1438677555' &&
assertion.actor_id == 'OPERATOR_ID' &&
assertion.sub == 'repo:NavaSanganakah-Multiventures/nasven-system:environment:production' &&
assertion.ref == 'refs/heads/main' &&
assertion.event_name == 'workflow_dispatch' &&
assertion.workflow_ref == 'NavaSanganakah-Multiventures/nasven-system/.github/workflows/sync-github-vars.yml@refs/heads/main'
```

3. Replace OPERATOR_ID above with the numeric GitHub ID of an authorized release operator distinct from the Director. Self-review prevention must remain enabled. Without a separate trusted operator leave sync disabled. Do not share credentials. In nasven-system set repository variable `NASVEN_RELEASE_DIRECTOR_ID=153520649` after confirming the release owner. Restrict GitHub environment `production` to main with reviewer approval. Set the following **environment variables** there, keeping staging separate.

| Name | Production value |
| --- | --- |
| NASVEN_VARIABLES_OPERATOR_ID | Same OPERATOR_ID as the provider condition |
| GCP_SECRETS_PROJECT_ID | nasven |
| GCP_SECRETS_SERVICE_ACCOUNT | nasven-system-vars@nasven.iam.gserviceaccount.com |
| GCP_WORKLOAD_IDENTITY_PROVIDER | projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL/providers/PROVIDER |
| ACCOUNT_WIDGET_SITE_ID_SHA256 | Lowercase SHA-256 of the verified public site ID, without a trailing newline |

Compute the pin independently from Cloudflare with `printf '%s' "$PUBLIC_SITE_ID" | sha256sum`. Never derive it from unverified sync input. Keep the confidential key separate.

4. For actual writes only, provision `VARIABLES_SYNC_TOKEN` as a fine-grained expiring Actions secret scoped to this repository with Variables read/write and mandatory metadata access only. Keep it in the protected production environment. Never grant Secrets or Contents write. The Rule 24 repo presence check can warn about environment-only secrets.

## Verify and recover

Run `python3 -IB backend/tests/test-public-vars.py` offline. After merge select Actions → Sync NASVEN public variables → main. The designated operator enters the numeric secret version after Director authorization. The Director must then approve the production environment job. Leave dry run on. Check the result before repeating for the same version with dry run off. Validate both repository variables. A partial write can occur across two API requests. Repeat the same version to reconcile or restore the previous public pin and version. No deletes or automatic deployment.

The later Core release must map ACCOUNT_WIDGET_SITE_ID to TURNSTILE_SITE_KEY and use TURNSTILE_HOSTNAMES unchanged. Provision TURNSTILE_SECRET_KEY separately under the approved credential policy. The proposed Google secret is nasven-system-prod-turnstile-secret-key. No access to that credential is needed by this workflow. Keep the new frontend held until staging verification succeeds.
