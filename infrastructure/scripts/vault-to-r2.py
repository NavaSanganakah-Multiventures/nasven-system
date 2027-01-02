#!/usr/bin/env python3
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Copy the VPS storage vault into the two R2 buckets (plan B7).
#
#   <vault>/public/...  -> R2_PUBLIC_BUCKET   (same key: "public/...")
#   <vault>/private/... -> R2_BUCKET          (same key: "private/...")
#
# Safety:
# - Read-only on the VPS: files are opened for reading, nothing is deleted or
#   moved. Symlinks are never followed. Only public/ and private/ are copied.
# - Dry run is the default and makes no network call. Use --apply to copy.
# - Credentials come from the environment only (R2_ACCESS_KEY_ID,
#   R2_SECRET_ACCESS_KEY); never from arguments, never printed or logged.
# - Idempotent: an object that already exists with the same sha256 is skipped.
#   An existing object with different content is a conflict and is NOT
#   overwritten (exit 1).
# - Every copy is verified by downloading the object and comparing sha256.
# - A manifest (key, size, sha256, bucket, status) is written with mode 0600.
#
# Environment: R2_BUCKET (private), R2_PUBLIC_BUCKET, R2_ACCOUNT_ID or
# R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, STORAGE_VAULT_PATH.
# Needs `pip install boto3` only for --apply.
#
# Read-only DB comparison: --compare-keys FILE (one storage_key per line,
# exported from Neon, see backend/docs/storage.md) lists DB rows whose file is
# not in the vault and vault files with no DB row. No DB credentials needed.
# ==============================================================================

import argparse
import datetime
import hashlib
import json
import os
import sys
from pathlib import Path

ZONES = ("public", "private")
CHUNK = 1024 * 1024


def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(CHUNK), b""):
            digest.update(block)
    return digest.hexdigest()


def sha256_remote(client, bucket, key):
    """Stream the object back and hash it. Returns (sha256, size) or None if absent."""
    try:
        body = client.get_object(Bucket=bucket, Key=key)["Body"]
    except Exception as exc:  # noqa: BLE001 - botocore ClientError without importing botocore
        code = str(getattr(exc, "response", {}).get("Error", {}).get("Code", ""))
        if code in ("404", "NoSuchKey", "NotFound"):
            return None
        raise
    digest, size = hashlib.sha256(), 0
    for block in iter(lambda: body.read(CHUNK), b""):
        digest.update(block)
        size += len(block)
    return digest.hexdigest(), size


def scan_vault(vault):
    """Yield (key, path, problem). `problem` is None for a copyable regular file."""
    root = Path(vault)
    for entry in sorted(root.iterdir()):
        if entry.name not in ZONES:
            yield entry.name, entry, "skipped_unknown_zone"
    for zone in ZONES:
        base = root / zone
        if base.is_symlink():
            yield zone, base, "zone_skipped_symlink"
            continue
        if not base.is_dir():
            yield zone, base, "zone_skipped_missing"
            continue
        for current, dirs, files in os.walk(base, followlinks=False):
            dirs.sort()
            for name in sorted(files):
                path = Path(current) / name
                key = path.relative_to(root).as_posix()
                if path.is_symlink() or not path.is_file():
                    yield key, path, "skipped_not_regular"
                elif ".." in key.split("/") or "\0" in key:
                    yield key, path, "skipped_bad_key"
                else:
                    yield key, path, None


def bucket_for(key, private_bucket, public_bucket):
    return public_bucket if key.startswith("public/") else private_bucket


def make_client(env):
    import boto3  # imported lazily: a dry run needs no AWS SDK

    endpoint = env.get("R2_ENDPOINT", "").strip() or (
        f"https://{env['R2_ACCOUNT_ID'].strip()}.r2.cloudflarestorage.com" if env.get("R2_ACCOUNT_ID", "").strip() else ""
    )
    if not endpoint.startswith("https://"):
        raise SystemExit("R2_ENDPOINT or R2_ACCOUNT_ID is required (https endpoint)")
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=env["R2_ACCESS_KEY_ID"],
        aws_secret_access_key=env["R2_SECRET_ACCESS_KEY"],
        region_name="auto",
    )


def copy_one(client, bucket, key, path, digest, size):
    existing = sha256_remote(client, bucket, key)
    if existing is not None:
        return "skipped_identical" if existing[0] == digest else "conflict_different_content"
    client.upload_file(str(path), bucket, key, ExtraArgs={"Metadata": {"sha256": digest}})
    back = sha256_remote(client, bucket, key)
    if back is None or back[0] != digest or back[1] != size:
        return "verify_failed"
    return "copied_verified"


def run(args, env, client=None, out=print):
    vault = Path(args.vault)
    if not vault.is_dir():
        raise SystemExit(f"vault folder not found: {vault}")
    private_bucket = env.get("R2_BUCKET", "").strip()
    public_bucket = env.get("R2_PUBLIC_BUCKET", "").strip()
    if not private_bucket:
        raise SystemExit("R2_BUCKET (private bucket) is required")
    if public_bucket and public_bucket == private_bucket:
        raise SystemExit("R2_PUBLIC_BUCKET must differ from R2_BUCKET")
    if args.apply:
        for name in ("R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"):
            if not env.get(name, "").strip():
                raise SystemExit(f"{name} is required for --apply (environment only)")
        client = client or make_client(env)

    entries = []
    for key, path, problem in scan_vault(vault):
        if problem:
            entries.append({"key": key, "size": None, "sha256": None, "bucket": None, "status": problem})
            if problem.startswith("zone_"):
                out(f"WARNING {problem}: zone '{key}' was not copied")
            continue
        size = path.stat().st_size
        digest = sha256_file(path)
        bucket = bucket_for(key, private_bucket, public_bucket)
        entry = {"key": key, "size": size, "sha256": digest, "bucket": bucket or None, "status": "would_copy"}
        if not bucket:
            entry["status"] = "error_no_public_bucket"
        elif args.apply:
            try:
                entry["status"] = copy_one(client, bucket, key, path, digest, size)
            except Exception as exc:  # noqa: BLE001 - report the class only, never a URL or credential
                entry["status"] = f"error_{type(exc).__name__}"
        entries.append(entry)
        out(f"{entry['status']:<28} {key}")

    manifest = {
        "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "mode": "apply" if args.apply else "dry-run",
        "vault": str(vault),
        "entries": entries,
    }
    # O_CREAT ignores the mode for an existing file, so fix it before any data is written.
    fd = os.open(args.manifest, os.O_WRONLY | os.O_CREAT, 0o600)
    os.fchmod(fd, 0o600)
    os.ftruncate(fd, 0)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2)
    # A missing zone is a failure by default: a wrong --vault path or an incomplete restore
    # must not look like a finished migration. --allow-missing-zone accepts a deliberately
    # absent zone (e.g. a school with no public files) but never an empty result.
    bad_prefixes = ["error_", "conflict_", "verify_failed", "zone_skipped_symlink"]
    if not getattr(args, "allow_missing_zone", False):
        bad_prefixes.append("zone_skipped_missing")
    failed = [e for e in entries if e["status"].startswith(tuple(bad_prefixes))]
    missing = [e["key"] for e in entries if e["status"] == "zone_skipped_missing"]
    if len(missing) == len(ZONES):
        out("ERROR: neither public/ nor private/ exists in the vault; wrong --vault path?")
        failed.append({"status": "error_no_zones"})
    elif not any(e["size"] is not None for e in entries):
        out("ERROR: no files found in the vault zones; nothing to migrate")
        failed.append({"status": "error_no_files"})
    counts = {}
    for e in entries:
        counts[e["status"]] = counts.get(e["status"], 0) + 1
    out(f"manifest: {args.manifest}  files: {len(entries)}  {json.dumps(counts, sort_keys=True)}")
    return 1 if failed else 0


def compare_keys(vault, keys_file, out=print):
    db_keys = {line.strip() for line in Path(keys_file).read_text(encoding="utf-8").splitlines() if line.strip()}
    vault_keys = {key for key, _path, problem in scan_vault(vault) if problem is None}
    missing_in_vault = sorted(db_keys - vault_keys)
    without_db_row = sorted(vault_keys - db_keys)
    for key in missing_in_vault:
        out(f"db_row_without_file  {key}")
    for key in without_db_row:
        out(f"file_without_db_row   {key}")
    out(f"db keys: {len(db_keys)}  vault files: {len(vault_keys)}  "
        f"db_without_file: {len(missing_in_vault)}  file_without_db: {len(without_db_row)}")
    return 1 if missing_in_vault else 0


def main(argv=None, env=None, client=None):
    env = os.environ if env is None else env
    parser = argparse.ArgumentParser(description="Copy the storage vault into the public/private R2 buckets.")
    parser.add_argument("--vault", default=env.get("STORAGE_VAULT_PATH", ""), help="vault folder (default: STORAGE_VAULT_PATH)")
    parser.add_argument("--apply", action="store_true", help="really copy (default is a dry run with no network)")
    parser.add_argument("--dry-run", action="store_true", help="explicit dry run (this is the default)")
    parser.add_argument("--allow-missing-zone", action="store_true", help="accept one absent public/ or private/ folder (still fails if both are absent or no files are found)")
    parser.add_argument("--manifest", default="vault-to-r2-manifest.json", help="manifest output path")
    parser.add_argument("--compare-keys", metavar="FILE", help="read-only: compare vault files with storage_key values exported from the DB")
    args = parser.parse_args(argv)
    if args.apply and args.dry_run:
        parser.error("--apply and --dry-run are mutually exclusive")
    if not args.vault:
        parser.error("--vault or STORAGE_VAULT_PATH is required")
    if args.compare_keys:
        return compare_keys(args.vault, args.compare_keys)
    return run(args, env, client)


if __name__ == "__main__":
    sys.exit(main())
