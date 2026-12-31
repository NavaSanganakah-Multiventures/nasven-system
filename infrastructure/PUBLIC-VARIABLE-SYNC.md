# NASVEN System public configuration validation

PARTIAL until a separately approved live validation and manual publication/read-back are verified. This phase only validates two public values from a pinned Google Secret Manager version. No GitHub variables are written by the workflow. It cannot install backend credentials or deploy. No changes to Pururupa. Do not provision a repository Variables-write credential; that permission also covers release-authorization and deployment-routing variables. Automated publication requires a separate reviewed permission-boundary design.

## Proposed bootstrap (only after separate approval)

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

3. Replace OPERATOR_ID above with the numeric GitHub ID of an authorized release operator distinct from the Director. Self-review prevention must remain enabled. Without a separate trusted operator leave validation disabled. Do not share credentials. In nasven-system set repository variable `NASVEN_RELEASE_DIRECTOR_ID=153520649` after confirming the release owner. Restrict GitHub environment `production` to main with reviewer approval. Set the following **environment variables** there, keeping staging separate.

| Name | Production value |
| --- | --- |
| NASVEN_VARIABLES_OPERATOR_ID | Same OPERATOR_ID as the provider condition |
| GCP_SECRETS_PROJECT_ID | nasven |
| GCP_SECRETS_SERVICE_ACCOUNT | nasven-system-vars@nasven.iam.gserviceaccount.com |
| GCP_WORKLOAD_IDENTITY_PROVIDER | projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL/providers/PROVIDER |
| ACCOUNT_WIDGET_SITE_ID_SHA256 | Lowercase SHA-256 of the verified public site ID, without a trailing newline |

Compute the pin independently from Cloudflare with `printf '%s' "$PUBLIC_SITE_ID" | sha256sum | cut -d' ' -f1`. Never derive it from unverified sync input. Keep the confidential key separate.

4. Do not create `VARIABLES_SYNC_TOKEN`. The workflow has no GitHub write path. Only an authorized administrator may manually publish the two verified public values after approval; verify both before release.

## Verify and recover

Run `python3 -IB backend/tests/test-public-vars.py` offline. After merge and separate live-pilot approval, select Actions → Validate NASVEN public variables → main. The designated operator enters the exact numeric secret version after Director authorization; the Director must then approve the production environment job. Confirm successful validation. Independently retrieve and compare the approved public widget ID and hostname, manually publish only those two repository variables, and verify both values before release. If manual publication is incomplete, keep release blocked until reconciled with the approved version or restored to the verified prior values. No automatic publication, deletes or deployment.

The later Core release must map ACCOUNT_WIDGET_SITE_ID to TURNSTILE_SITE_KEY and use TURNSTILE_HOSTNAMES unchanged. Provision TURNSTILE_SECRET_KEY separately under the approved credential policy. The proposed Google secret is nasven-system-prod-turnstile-secret-key. No access to that credential is needed by this workflow. Keep the new frontend held until staging verification succeeds.
