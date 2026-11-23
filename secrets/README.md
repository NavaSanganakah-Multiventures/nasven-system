# secrets/

Encrypted credential archives. **Ciphertext only — never a plaintext file.**

| File | What |
|---|---|
| `vps.enc.env` | the VPS `.env`, encrypted with SOPS + age |

Nothing here is readable without the age key, which is held offline by the
Director and is not in this repository, not in any CI variable, and not in any
password manager. That is the whole point: the repository is safe to clone.

To encrypt or decrypt, see `docs/secrets-backup.md`.
