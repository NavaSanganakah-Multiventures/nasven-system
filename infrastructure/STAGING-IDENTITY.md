# NASVEN System staging identity rehearsal

**PARTIAL.** The offline regression test needs no cloud access. The manual probe checks a small permission set on two empty staging resources only. It never requests secret data. Keep Rule 24 in force. Do not run the historical Cloud Run bootstrap.

## Setup after governance approval

1. Verify the Google project ID is `nasven`. Configure a GitHub environment named `staging` limited to main with required Director review. Set the numeric repository variable `NASVEN_RELEASE_DIRECTOR_ID`. Do not give this workflow repository write access.
2. Use a dedicated workload identity pool/provider for the NASVEN System staging probe. Trust GitHub's OIDC issuer and the provider audience. Map google.subject to assertion.sub and attribute.repository_id to assertion.repository_id. Require all of the following in the provider condition, replacing both numeric placeholders with verified IDs from GitHub.

```
assertion.repository_owner_id == 'OWNER_ID' &&
assertion.repository_id == 'REPOSITORY_ID' &&
assertion.sub == 'repo:NavaSanganakah-Multiventures/nasven-system:environment:staging' &&
assertion.ref == 'refs/heads/main' &&
assertion.event_name == 'workflow_dispatch' &&
assertion.workflow_ref == 'NavaSanganakah-Multiventures/nasven-system/.github/workflows/staging-identity-check.yml@refs/heads/main'
```

3. Grant only the pool principal set for this repository ID `roles/iam.workloadIdentityUser` on `nasven-system-staging-secrets@nasven.iam.gserviceaccount.com`. No user-managed key or project-wide role. Keep deployer, production, Pururupa and runtime identities separate.
4. An administrator must verify both empty Secret Manager resources exist before each run. Use `nasven-system-staging-probe-allow` and `nasven-system-staging-probe-deny`. Add no versions. Grant the staging account `roles/secretmanager.secretAccessor` only on the allow resource. A missing deny resource can also produce an empty permissions reply.
5. Set these **staging environment variables** in GitHub Actions.

| Name | Value |
| --- | --- |
| GCP_SECRETS_PROJECT_ID | nasven |
| GCP_SECRETS_SERVICE_ACCOUNT | nasven-system-staging-secrets@nasven.iam.gserviceaccount.com |
| GCP_WORKLOAD_IDENTITY_PROVIDER | projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL/providers/PROVIDER |

Run `bash backend/tests/test-staging-identity.sh` locally. After review, merge and separate approval, dispatch the staging identity check on main. Expect only versions.access on allow and no listed permissions on deny. Check audit logs and independently review inherited roles. A pass does not prove actual payload retrieval or authorize secret migration.

For rollback revoke the workload identity binding, remove the resource grant, disable the dedicated provider and verify denial after outstanding tokens expire. Leave production and existing GitHub secrets untouched.
