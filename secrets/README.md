# secrets/

Encrypted credential archives. **Ciphertext only — never a plaintext file.**

| File | What |
|---|---|
| `vps.enc.env` | the VPS `.env`, encrypted with SOPS + age |
| `oidc.enc.env` | the OIDC signing key (`OIDC_PRIVATE_KEY`), same treatment |

Nothing here is readable without the age key. That key is held offline by the
Director — not in this repository, not in a CI variable, not in a plaintext cloud
folder. The repository is therefore safe to clone, fork and back up.

## Why an archive in git, and not a cloud folder

| | encrypted file in git | Google Drive / Dropbox | a small secrets app of our own |
|---|---|---|---|
| Readable years later | yes, `sops -d` | only while the account lives | only while the app runs |
| Survives losing a laptop | yes, it is in the repo | yes | depends on the host |
| Leak surface | the age key, one thing | the whole account | the app, its database, its key |
| Effort | none after setup | none | a security product to build and patch |
| Versioned | yes — every rotation is a commit | no | only if built | 

A cloud folder is fine as an **extra copy of the already-encrypted file**. It is
never the place for a plaintext `.env`, and never the place for the age key: one
compromised account would then hand over everything at once.

Building our own secrets manager is a real product, not a chore — encryption at
rest, key rotation, audit log, backups, authentication. For five people it
concentrates risk rather than removing it. If NASVEN ever sells one, that is a
different decision made on purpose.

## Where the age key goes

Two copies, in two places, neither of them online in plaintext:

1. **paper**, written out, in a locked drawer or locker
2. **a password manager** (Bitwarden or KeePassXC), as a secure note

Lose both and every archive here is gone permanently. There is no recovery, by
design — anything that could recover it could also decrypt it.

To encrypt or decrypt, see `docs/secrets-backup.md`.
