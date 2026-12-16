"""Sync user-created cowork skills from core-api into ./skills/.

The DeepAgents ``skill_agent`` discovers skills from
``skills/<slug>/SKILL.md`` files, but user-created skills live in the
core-api database. This stdlib-only script pulls the export endpoint

    GET {CORE_API_URL}/cowork/internal/skills-export
    header: x-cowork-internal-token: <COWORK_INTERNAL_TOKEN>

(envelope ``{"success": true, "data": [{id, name, description,
instructions, enabled, source}, ...]}``) and materialises every enabled,
non-system skill as a ``SKILL.md`` folder the skill_agent can execute.

Safety rules:
- The two built-in system folders are never overwritten or deleted,
  even if an export entry slugifies to their name.
- Folders listed in ``skills/.sync-manifest.json`` are managed by this
  script: managed folders missing from an export are removed. Folders
  not in the manifest are never touched.

Usage:
    python sync_skills.py [--from-file EXPORT.json] [--dry-run]
                          [--skills-dir PATH]
"""
import argparse
import json
import os
import re
import shutil
import sys
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_CORE_API_URL = "http://127.0.0.1:3000/api/v1"
PROTECTED_SLUGS = frozenset({
    "samagra-jyotish-vishleshan-paddhati",
    "jyotish-ganana-engine",
})
MANIFEST_NAME = ".sync-manifest.json"
SKILL_FILENAME = "SKILL.md"
EXPORT_PATH = "/cowork/internal/skills-export"
_ID_PREFIX_LEN = 8

_SAFE_SLUG_RE = re.compile(r"[a-z0-9][a-z0-9-]*")


def slugify(name, skill_id=None):
    """Lowercase ASCII slug: non-alnum runs become a single '-'.

    Nothing is transliterated, so an all-non-ASCII name -> "" and we fall
    back to a prefix of the skill id.
    """
    raw = "" if name is None else str(name)
    slug = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    if slug:
        return slug
    if skill_id is not None and str(skill_id).strip():
        cleaned = re.sub(r"[^a-z0-9]+", "-", str(skill_id).lower()).strip("-")
        if cleaned:
            return cleaned[:_ID_PREFIX_LEN].strip("-") or cleaned
    return "unnamed-skill"


# Backwards-friendly alias
make_slug = slugify


def _yaml_scalar(value):
    """Single-line YAML scalar for the description frontmatter field.

    Plain style for ordinary text (keeps generated files identical in
    shape to the hand-written system skills); JSON double-quoting --
    which is also valid YAML -- when the text would not parse plain.
    """
    text = " ".join(str(value).split())
    if not text:
        return '""'
    needs_quote = (
        text[0] in "-?:,[]{}#&*!|>'\"%@`"
        or ": " in text
        or text.endswith(":")
        or " #" in text
        or any(ch in text for ch in ('"', "\\"))
        or text.lower() in {"true", "false", "null", "yes", "no", "on", "off", "~"}
    )
    if not needs_quote:
        try:
            float(text)
            needs_quote = True
        except ValueError:
            pass
    if needs_quote:
        return json.dumps(text, ensure_ascii=False)
    return text


def build_skill_md(skill, slug):
    """Render SKILL.md content (frontmatter + instructions body)."""
    desc = " ".join(str(skill.get("description") or "").split())
    if not desc:
        desc = " ".join(str(skill.get("name") or "").split()) or slug
    instructions = skill.get("instructions")
    body = "" if instructions is None else str(instructions)
    if not body.strip():
        body = desc
    return (
        "---\n"
        f"name: {slug}\n"
        f"description: {_yaml_scalar(desc)}\n"
        "---\n"
        "\n"
        f"{body.strip()}\n"
    )


# Alias with the other natural name
render_skill_md = build_skill_md


def extract_skills(payload):
    """Accept the API envelope or a bare list; return the skill list."""
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        if payload.get("success") is False:
            raise ValueError(f"export reports failure: {payload.get('message') or payload}")
        data = payload.get("data")
        if isinstance(data, list):
            return data
        raise ValueError("export envelope has no list 'data' field")
    raise ValueError(f"unexpected export payload type: {type(payload).__name__}")


def load_export_from_file(path):
    text = Path(path).read_bytes().decode("utf-8-sig")
    return extract_skills(json.loads(text))


def fetch_export(core_api_url, token):
    url = core_api_url.rstrip("/") + EXPORT_PATH
    request = urllib.request.Request(
        url,
        headers={
            "x-cowork-internal-token": token,
            "Accept": "application/json",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read()
    except urllib.error.HTTPError as exc:
        detail = ""
        try:
            detail = exc.read().decode("utf-8", "replace")[:300].strip()
        except Exception:
            pass
        raise RuntimeError(f"GET {url} failed with HTTP {exc.code} {exc.reason}" + (f": {detail}" if detail else "")) from exc
    except (urllib.error.URLError, OSError, TimeoutError) as exc:
        raise RuntimeError(f"GET {url} failed: {exc}") from exc
    return extract_skills(json.loads(raw.decode("utf-8-sig")))


def _is_managed_slug(slug):
    return (
        isinstance(slug, str)
        and _SAFE_SLUG_RE.fullmatch(slug) is not None
        and slug not in PROTECTED_SLUGS
    )


def read_manifest(skills_dir):
    """Return the previously managed slugs ([] if none/unreadable)."""
    path = Path(skills_dir) / MANIFEST_NAME
    if not path.exists():
        return []
    try:
        payload = json.loads(path.read_bytes().decode("utf-8-sig"))
    except Exception as exc:
        print(f"warning: ignoring unreadable manifest {path}: {exc}", file=sys.stderr)
        return []
    if isinstance(payload, dict):
        for key in ("skills", "managed", "slugs"):
            if isinstance(payload.get(key), list):
                payload = payload[key]
                break
        else:
            return []
    if not isinstance(payload, list):
        return []
    return [s for s in payload if isinstance(s, str)]


def _folder_for(skills_dir, slug):
    folder = (Path(skills_dir) / slug)
    # Belt-and-braces: the folder must stay directly inside skills_dir.
    if folder.resolve().parent != Path(skills_dir).resolve():
        raise ValueError(f"unsafe skill slug: {slug!r}")
    return folder


def plan_sync(skills, skills_dir):
    """Compute desired files, removals and skip reasons without writing."""
    desired = {}  # slug -> SKILL.md content (last export entry wins)
    skipped = []
    for entry in skills:
        if not isinstance(entry, dict):
            skipped.append(("invalid entry", repr(entry)[:80]))
            continue
        if not entry.get("enabled"):
            skipped.append(("disabled", entry.get("name") or entry.get("id")))
            continue
        if str(entry.get("source") or "").strip().lower() == "system":
            skipped.append(("system source", entry.get("name") or entry.get("id")))
            continue
        slug = slugify(entry.get("name"), entry.get("id"))
        if slug in PROTECTED_SLUGS:
            skipped.append(("protected system folder", slug))
            continue
        desired[slug] = build_skill_md(entry, slug)

    old_managed = {s for s in read_manifest(skills_dir) if _is_managed_slug(s)}
    removed = sorted(old_managed - set(desired))
    return {"desired": desired, "removed": removed, "skipped": skipped,
            "old_managed": old_managed}


def perform_sync(skills, skills_dir, dry_run=False):
    """Apply (or, with dry_run, only plan) the sync. Returns a summary dict."""
    skills_dir = Path(skills_dir)
    plan = plan_sync(skills, skills_dir)
    desired, removed = plan["desired"], plan["removed"]

    created, updated, unchanged = [], [], []
    for slug, content in desired.items():
        target = _folder_for(skills_dir, slug) / SKILL_FILENAME
        if target.exists():
            try:
                current = target.read_bytes().decode("utf-8-sig")
            except Exception:
                current = None
            (unchanged if current == content else updated).append(slug)
        else:
            created.append(slug)

    summary = {
        "exported": len(skills),
        "desired": sorted(desired),
        "created": sorted(created),
        "updated": sorted(updated),
        "unchanged": sorted(unchanged),
        "removed": removed,
        "skipped": plan["skipped"],
        "dry_run": dry_run,
        "skills_dir": str(skills_dir),
    }
    if dry_run:
        return summary

    skills_dir.mkdir(parents=True, exist_ok=True)
    for slug, content in desired.items():
        if slug in unchanged:
            continue
        folder = _folder_for(skills_dir, slug)
        folder.mkdir(parents=True, exist_ok=True)
        (folder / SKILL_FILENAME).write_bytes(content.encode("utf-8"))

    for slug in removed:  # only slugs previously in our manifest
        folder = _folder_for(skills_dir, slug)
        if folder.is_dir() and not folder.is_symlink():
            shutil.rmtree(folder)
        elif folder.exists() or folder.is_symlink():
            folder.unlink()

    manifest_path = skills_dir / MANIFEST_NAME
    manifest_path.write_bytes(
        (json.dumps(sorted(desired), indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    )
    return summary


# Natural alias for importers
sync_skills = perform_sync


def _print_summary(summary, source_desc):
    skipped = summary["skipped"]
    by_reason = {}
    for reason, _ in skipped:
        by_reason[reason] = by_reason.get(reason, 0) + 1
    mode = "DRY-RUN (nothing written)" if summary["dry_run"] else "applied"
    print(f"Sync summary [{mode}]")
    print(f"  skills dir : {summary['skills_dir']}")
    print(f"  source     : {source_desc}")
    print(f"  exported   : {summary['exported']}")
    print(f"  desired    : {len(summary['desired'])} ({', '.join(summary['desired']) or 'none'})")
    if skipped:
        detail = ", ".join(f"{r}={n}" for r, n in sorted(by_reason.items()))
        print(f"  skipped    : {len(skipped)} ({detail})")
        for reason, who in skipped:
            print(f"    skip [{reason}]: {who}")
    verb = "would write" if summary["dry_run"] else "wrote"
    for slug in summary["created"]:
        print(f"  {verb} (create) skills/{slug}/{SKILL_FILENAME}")
    for slug in summary["updated"]:
        print(f"  {verb} (update) skills/{slug}/{SKILL_FILENAME}")
    for slug in summary["unchanged"]:
        print(f"  unchanged skills/{slug}/{SKILL_FILENAME}")
    for slug in summary["removed"]:
        print(f"  {'would remove' if summary['dry_run'] else 'removed'} skills/{slug}/ (no longer in export)")
    if summary["dry_run"]:
        print(f"  would update manifest {MANIFEST_NAME} -> {summary['desired']}")
    else:
        print(f"  manifest   : {MANIFEST_NAME} -> {summary['desired']}")
    print("Sync complete." if not summary["dry_run"] else "Dry-run complete: no files changed.")


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Sync user-created cowork skills from core-api into ./skills/ "
                    "(skills/<slug>/SKILL.md + .sync-manifest.json).",
    )
    parser.add_argument("--from-file", metavar="PATH",
                        help="read the export JSON from PATH (envelope or bare array) instead of HTTP")
    parser.add_argument("--dry-run", action="store_true",
                        help="print planned actions and write nothing")
    parser.add_argument("--skills-dir", metavar="PATH",
                        help="skills directory (default: ./skills next to this script)")
    args = parser.parse_args(argv)

    skills_dir = (
        Path(args.skills_dir)
        if args.skills_dir
        else Path(__file__).resolve().parent / "skills"
    )

    try:
        if args.from_file:
            skills = load_export_from_file(args.from_file)
            source_desc = f"file {args.from_file}"
        else:
            token = (os.environ.get("COWORK_INTERNAL_TOKEN") or "").strip()
            if not token:
                print("error: COWORK_INTERNAL_TOKEN is not set "
                      "(required unless --from-file is used)", file=sys.stderr)
                return 1
            core_api_url = (os.environ.get("CORE_API_URL") or "").strip() or DEFAULT_CORE_API_URL
            skills = fetch_export(core_api_url, token)
            source_desc = f"{core_api_url.rstrip('/')}{EXPORT_PATH}"
    except FileNotFoundError as exc:
        print(f"error: export file not found: {exc.filename or args.from_file}", file=sys.stderr)
        return 1
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"error: failed to load skill export: {exc}", file=sys.stderr)
        return 1

    try:
        summary = perform_sync(skills, skills_dir, dry_run=args.dry_run)
    except (OSError, ValueError) as exc:
        print(f"error: skill sync failed: {exc}", file=sys.stderr)
        return 1

    _print_summary(summary, source_desc)
    return 0


if __name__ == "__main__":
    sys.exit(main())
