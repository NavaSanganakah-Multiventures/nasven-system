# Secrets — where each one lives, and how to get it back

Date: 23-11-2026 · Status: **PARTIAL** — folder, script and rules are in; the age
key does not exist yet, so nothing is encrypted so far.

## The split

| What | Where | Why there |
|---|---|---|
| CI tokens (`CLOUDFLARE_API_TOKEN`, `NEON_DATABASE_URL`) | GitHub Actions secrets | the runner must read them; GitHub is the only place a runner can reach |
| The VPS `.env` archive | `secrets/vps.enc.env`, encrypted | must be readable later, by a human, years from now |
| The age key | **offline, on paper, with the Director** | it is the root of trust; anything online is not offline |

GitHub Actions secrets are deliberately **write-only**: once saved, the value
can never be read back. That makes them right for a token a machine consumes
and wrong for an archive a person needs to restore. That is the whole reason
this folder exists.

## One-time setup

```bash
# 1. Install the tools (Debian/Ubuntu)
sudo apt install age
curl -L -o /usr/local/bin/sops \
  https://github.com/getsops/sops/releases/latest/download/sops-v3.9.4.linux.amd64
sudo chmod +x /usr/local/bin/sops

# 2. Create the key — ONCE. Losing it means the archive is gone forever.
age-keygen -o ~/.config/sops/age/keys.txt
# prints: Public key: age1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# 3. Print the key and store it offline: paper in a locker, or two USB sticks
#    in two places. Do NOT put it in the repo, in CI, or in a chat.
cat ~/.config/sops/age/keys.txt
```

Then write the public key into `.sops.yaml` at the repo root:

```yaml
creation_rules:
  - path_regex: secrets/.*\.enc\.env$
    age: age1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

## Encrypt the VPS environment

Run this **on the VPS**, so the plaintext never travels:

```bash
./scripts/secrets/encrypt-env.sh encrypt /opt/nasven/.env
head -3 secrets/vps.enc.env     # must look like ciphertext, not like FOO=bar
git add secrets/vps.enc.env && git commit -m "chore(secrets): archive the VPS env"
```

## Restore after a disaster

```bash
./scripts/secrets/encrypt-env.sh decrypt
# writes a mode-600 temp file and prints the install command
```

## Rules that are not negotiable

1. **Never commit plaintext.** Not `.env`, not `vps.env`, not a screenshot of one.
2. **Never put the age key in CI.** A CI-held key turns every workflow edit into
   a full credential leak.
3. **Rotate by re-encrypting, not by editing.** Change the value on the VPS,
   re-run `encrypt`, commit. The old ciphertext stays in history, which is fine —
   it is unreadable, and it shows what changed when.
4. **If the key leaks, treat every credential in the archive as burned** and
   rotate all of them: JWT secrets, DB password, SMTP token, LiveKit keys.
5. **`PORTAL_ENCRYPTION_KEY` is not rotatable without a migration.** Changing it
   makes already-encrypted portal data unreadable. Rotate it only with
   `PORTAL_ENCRYPTION_KEY_PREVIOUS` set, and a re-encryption job in place.

## Why not a small VM

A VM holding credentials is a server to patch, firewall and back up — and its
compromise leaks everything at once. It also needs its own credential to reach,
which is the same problem one level down. An encrypted file in git needs no
server, no patching, and no network: it is readable on a laptop on a plane.

## How to read it back, and how to export

Reading is the whole reason the archive exists, so it is one command:

```bash
sops -d secrets/vps.enc.env                    # print it
sops -d --extract '["JWT_ACCESS_SECRET"]' secrets/vps.enc.env   # one value only

# Export to a file. The umask matters: a shell with the common 022 would create
# /tmp/vps.env readable by every user on the machine.
(umask 077 && sops -d secrets/vps.enc.env > /tmp/vps.env)
```

Or through the script, which writes a mode-600 temp file instead of printing to a
terminal where it would land in scrollback:

```bash
./scripts/secrets/encrypt-env.sh decrypt vps
```

`decrypt` takes a name, so the OIDC archive works the same way:

```bash
./scripts/secrets/encrypt-env.sh decrypt oidc
```

### Rotating a value

```bash
sops secrets/vps.enc.env        # opens an editor, edit in place, save
git add secrets/vps.enc.env && git commit -m "chore(secrets): rotate SMTP_PASS"
```

Rotate by re-encrypting, never by editing the plaintext and re-adding it. The old
ciphertext stays in history: it is unreadable, and it records what changed when.

## Where the age key lives — decided, not left open

| Copy | Where | Why |
|---|---|---|
| 1 | **paper**, locked drawer or bank locker | survives disk failure, account loss, company changes |
| 2 | **password manager** (Bitwarden / KeePassXC), secure note | survives the paper being lost; still encrypted at rest |

Nowhere else. Not in the repository, not in CI, not in a Google Drive folder, not
in a screenshot, not in a chat.

Two copies in two places is the minimum: one is a single point of failure, three
is a habit that stops being followed.

### Why not Google Drive for the secrets themselves

A cloud folder is an account, and an account is one password away from handing
over everything inside it at once. It is a perfectly good place for an **extra
copy of the already-encrypted** `secrets/*.enc.env` — the ciphertext is useless
without the age key. It is never the place for a plaintext `.env`, and never the
place for the age key.

### Why not build our own secrets app

Because the hard part of a secrets manager is not storing a value, it is key
management: rotation, audit, backup, and the authentication in front of it. A
homemade one concentrates every credential behind a service we would then have to
patch forever. For a team this size it adds risk instead of removing it. The
encrypted file needs no server, no patching and no network.

