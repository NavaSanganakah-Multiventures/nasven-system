# NASVEN — Full VPS Snapshot (system + database + vault + volumes)

This folder extends the existing backup tooling in this repo. `nasven-backup-engine.sh`
already covers the database, the storage vault, `.env` and the origin certificates.
What it does **not** capture is the machine itself — so a new VPS restored from it
comes back as data without a working stack. These three scripts close that gap.

| Script | Purpose |
|---|---|
| `full-vps-backup.sh` | Superset of `nasven-backup-engine.sh`: adds the system layer, PostgreSQL roles, Docker volumes and per-member checksums |
| `verify-snapshot.sh` | Proves a bundle is complete and restorable, offline, without touching anything |
| `full-vps-restore.sh` | Rebuilds a fresh VPS: packages → system config → roles → DB → vault → volumes → secrets → PM2 → health |

Bundle member names stay identical to the old engine (`manifest.json`,
`database.sql.gz.enc`, `storage.tar.gz.enc`, `meta.tar.gz.enc`), so
`infrastructure/scripts/vps-disaster-restore.sh` can still read a bundle produced here.

## What the existing engine misses

These are gaps I found while reading the repo, not opinions:

1. **Roles are never backed up.** `nasven-backup-engine.sh` dumps only `nasven_db`.
   `vps-disaster-restore.sh` then runs `CREATE DATABASE nasven_db OWNER nasven_user` —
   which fails on a fresh VPS because the `nasven_user` role does not exist there.
   The new engine adds `pg_dumpall --globals-only`.
2. **Two deployment models, one assumption.** `docker-compose.yml` runs
   `postgres:17-alpine` in a container with named volumes `nasven_pgdata` and
   `nasven_media_vault`; `setup-vps.sh` and the PM2 ecosystem assume a host PostgreSQL
   and `/var/nasven/storage`. The engine calls `sudo -u postgres pg_dump`, which finds
   no cluster when the Compose stack is the live one — the backup fails silently in
   the status file as `success: true` only because the script writes it after the dump
   succeeds, so a failure leaves a stale status. The new engine detects which model is
   actually running and dumps accordingly.
3. **The media vault can be missed entirely.** Under Compose, uploads live in the
   `nasven_media_vault` volume, not in `/var/nasven/storage`. The old engine would
   store an empty storage archive and still report success.
4. **A public constant can encrypt your backup.** If `BACKUP_PASSPHRASE` and
   `JWT_ACCESS_SECRET` are both unset, the engine falls back to
   `NasvenSovereignBackupKey2026Secure` — a string that is in this repository. Anyone
   with the R2 bucket can decrypt the database. The new engine refuses to run instead.
5. **Checksums are written but never verified.** `manifest.json` carries sha256 values;
   `vps-disaster-restore.sh` never checks them, so a truncated download restores as a
   half-empty database. The new restore verifies every member before it decrypts.
6. **Nothing above the application.** No apt package list, no `/etc`, no systemd units,
   no cron, no Caddy, LiveKit, coturn, WireGuard or Prometheus config, no PM2 dump.
   On a fresh Ubuntu box `vps-disaster-restore.sh` assumes `pm2`, `caddy` and a
   provisioned repo already exist — `setup-vps.sh` is locked after one run, so it
   cannot rebuild them either.
7. **No integrity across the encryption layer.** AES-256-CBC without a MAC is
   malleable; the manifest hash is what protects it, which is exactly why the restore
   must check it.

## Install (once, on the production VPS)

```bash
cd /home/ubuntu/nasven-backend
chmod +x infrastructure/backups/full-vps/*.sh

sudo cp infrastructure/backups/full-vps/systemd/nasven-full-backup.* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now nasven-full-backup.timer
systemctl list-timers nasven-full-backup.timer

# passphrase: add to $APP_DIR/.env (already gitignored) if not present
grep -q '^BACKUP_PASSPHRASE=' .env || echo "BACKUP_PASSPHRASE=$(openssl rand -base64 32)" >> .env
chmod 600 .env
```

Store that passphrase in your password manager. Without it every snapshot is
permanently unreadable — that is the point of encrypting them.

## Daily use

```bash
sudo infrastructure/backups/full-vps/full-vps-backup.sh --dry-run   # plan only
sudo infrastructure/backups/full-vps/full-vps-backup.sh             # real run

sudo infrastructure/backups/full-vps/verify-snapshot.sh \
  /var/nasven/backups/nasven_snapshot_$(date +%Y%m%d)_*.tar --deep
```

Output: `/var/nasven/backups/nasven_snapshot_<stamp>.tar` (mode 600), synced to
`r2:nasven-backups/snapshots/`, plus `last_backup.json` in the same shape the
`/api/v1/system/backups/status` endpoint already reads.

## Restore onto a new VPS

```bash
sudo apt update && sudo apt install -y tmux git
tmux new -s restore

git clone https://github.com/NavaSanganakah-Multiventures/nasven-system.git /home/ubuntu/nasven-backend
cd /home/ubuntu/nasven-backend
rclone copy r2:nasven-backups/snapshots/nasven_snapshot_<stamp>.tar /var/nasven/backups/

sudo infrastructure/backups/full-vps/full-vps-restore.sh \
  /var/nasven/backups/nasven_snapshot_<stamp>.tar
```

Flags: `--db-only` (data only, leaves the machine alone), `--skip-system`
(keeps the new box's `/etc` — use this when the new VPS is on a different
provider or network), `--yes` (no confirmation prompt).

Then: point the Cloudflare A-record at the new IP, confirm TLS, and remember the
Caddyfile is regenerated from the `hosting_domains` table by the panel — do not
hand-edit it after restore.

## The clone decision

| Approach | Gives you | Cost |
|---|---|---|
| Provider snapshot / image | Whole disk, identical machine, ~10 min | Tied to the provider and account; opaque; useless if the account is lost |
| This bundle | Portable, inspectable, restores anywhere, can restore only data | Slower; needs the same Ubuntu major version |
| `docker commit` / `docker save` | The two service images | Does not carry volumes or the host layer |

Use the provider snapshot weekly for speed and this bundle daily for portability.
Keep a third copy off-site — R2 is one provider, not three.

## Restore drill (monthly)

```bash
sudo infrastructure/backups/full-vps/full-vps-restore.sh <bundle> --db-only
psql -h 127.0.0.1 -U nasven_user -d nasven_db -c "select count(*) from system_script_executions;"
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/health
```

`rules/03-infrastructure-vps.md` already says a backup is only real after a restore
test. This drill is how you honour that line. Record the time it takes — that is your
real RTO, not the sub-5-minute claim in `backend/docs/disaster-recovery.md`.

## Files

```
infrastructure/backups/full-vps/
├── full-vps-backup.sh
├── full-vps-restore.sh
├── verify-snapshot.sh
├── systemd/nasven-full-backup.service
├── systemd/nasven-full-backup.timer
└── README.md
```
