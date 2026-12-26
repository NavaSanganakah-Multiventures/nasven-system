"""Check Markdown destinations against the flat NASVEN Docs Portal source routes.

Usage: python3 scripts/docs/check-portal-routes.py [--root CHECKOUT]
Exit 0 = all checked routes have canonical source files, 1 = missing routes,
2 = unable to read the source collection. No network or generated docs needed.
This is a source-only check, not a rendered page, anchor, or deployment audit.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
PARSER = REPO / ".opencode/skills/docs-governance/scripts"
# Keep the read-only check from generating bytecode in the checkout.
sys.dont_write_bytecode = True
sys.path.insert(0, str(PARSER))
from markdown_links import markdown_link_targets, normalize_link_target


def source_route(raw: str) -> str | None:
    # Only origin-root Markdown paths; an encoded or relative path does not
    # become origin-root merely because the generic parser normalizes it.
    if not raw.lstrip().removeprefix("<").startswith("/"):
        return None
    target = normalize_link_target(raw)
    if target is None or not (target == "/docs" or target.startswith("/docs/")):
        return None
    return target.removesuffix("/")


def audit(root: Path) -> int:
    root = root.resolve()
    canonical = root / "backend/docs"
    if not canonical.resolve().is_relative_to(root):
        raise ValueError("canonical source collection escapes the checkout")
    # Mirrors next.config.ts's flat, case-sensitive *.md copy; nested sources
    # are not portal pages. Reject ambiguous entries rather than follow links.
    files = sorted(path for path in canonical.iterdir() if path.name.endswith(".md"))
    if not files:
        raise ValueError("no canonical Markdown files found in backend/docs")
    if any(path.is_symlink() or not path.is_file() for path in files):
        raise ValueError("unsupported non-regular Markdown entry in backend/docs")
    # lib/source.ts maps index.md to /docs, each other source to /docs/<slug>.
    routes = {"/docs" if path.name == "index.md" else f"/docs/{path.stem}" for path in files}

    checked = 0
    missing: set[tuple[str, str]] = set()
    for path in files:
        for raw in markdown_link_targets(path.read_text(encoding="utf-8")):
            route = source_route(raw)
            if route is None:
                continue
            checked += 1
            if route not in routes:
                missing.add((path.relative_to(root).as_posix(), route))

    for source, route in sorted(missing):
        print(f"Missing portal source route: {source!r} -> {route!r}")
    print(f"Checked {checked} portal route references in {len(files)} canonical Markdown files; "
          f"{len(missing)} unresolved source/route pairs.")
    return 1 if missing else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=REPO, help="checkout root (default: this repository)")
    args = parser.parse_args()
    try:
        return audit(args.root)
    except (OSError, UnicodeError, ValueError) as error:
        print(f"Cannot audit portal source routes: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
