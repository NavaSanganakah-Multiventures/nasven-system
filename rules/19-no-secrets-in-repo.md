# 19 — No secrets in the repository

Status: **enforced** · Applies to every branch, every contributor, every app.

## The rule

A credential never enters a commit. Not in a file, not in a comment, not in a
test fixture, not in a `.env` that "will be removed later". If a value can be
used to log in, sign a request, spend money or read data, it lives in **GitHub
repository secrets**, and only there.

A secret that has been committed is compromised the moment it is pushed. Deleting
the line in the next commit does not help: the value stays in the history, in
every clone, and in every fork.

## What counts as a secret

API tokens and keys (Cloudflare, R2, Neon, LiveKit, Razorpay, GitHub), database
URLs with a password, JWT signing keys, SMTP credentials, SSH private keys,
Android signing material (`key.properties`, `*.jks`), encryption passphrases, and
any customer or client record.

~~The [planned Google Secret Manager transition](../infrastructure/SECRET-MANAGER-MIGRATION.md)
requires a reviewed policy update before activation.~~ **Superseded 2027-01-02
for the Core API on Cloud Run:** Secret Manager is its authoritative store under
Rule 24 (Director, 2027-01-01; reason: the Core workflow already reads it;
approval: the Director's merge of this PR). Other services move only with their own
reviewed change, and the VPS rollback path keeps its current store (Rule 07 §6). Public configuration
and credentials must have separate access controls. Never commit an export,
service-account JSON key, decoded bundle or private value to this repository.

## Where values live instead

| Value | Home |
| --- | --- |
| Runtime configuration | GitHub repository secrets → `secrets-sync.yml` → Worker |
| Local development | `.env` (gitignored) copied from `.env.example` |
| Android signing | `android/key.properties` (gitignored) + the four release secrets |
| Anything else | Ask before inventing a third place |

`.env.example` documents the **names** with empty or obviously fake values. It
never carries a real one.

## Enforcement

1. `.gitignore` excludes `.env*` (except `.env.example` and
   the tracked root `.env.development` whose only active assignment is `NODE_ENV=development`), `key.properties`,
   `*.jks`, `*.keystore`, `*.pem` and `id_rsa*`.
2. The secret-scan workflow checks that the tracked root `.env.development` has exactly one active assignment: `NODE_ENV=development`.
3. `.github/workflows/secret-scan.yml` runs gitleaks on every push and pull
   request, over the full history, and fails the job on a finding. The value is
   redacted in the log.
4. Optional but recommended locally:
   ```bash
   docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest \
     detect --source /repo --config /repo/.gitleaks.toml --redact
   ```

## If a secret does land

1. **Rotate it first** — at the provider, immediately. Rotation is the fix; the
   commit is only the symptom.
2. Then remove it from the working tree, add the path to `.gitignore` if it was
   a file, and record the incident in the run log of the service it belonged to.
3. Rewriting history is optional and is **not** a substitute for rotation. If the
   repository was public at any point, assume the value is already copied.

## Pull request rule

A pull request that adds a secret is closed, not fixed in review. The author
rotates the credential, then re-opens with the value removed from the branch.
