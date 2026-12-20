"""Security gates for the Cowork LangGraph service.

Single source of truth for two fail-closed decisions:

1. Is this deployment PRODUCTION? The rule is inverted from a naive
   allowlist: an UNRECOGNISED marker counts as production, so typos
   (`prod`, `live`, `Production `) can never accidentally open the
   service. Only an explicit dev marker (or a truly empty marker, i.e.
   a plain `langgraph dev` on a laptop) counts as dev.
2. Is the skill EXEC tool (host shell) allowed? Shell exec is never
   allowed in production regardless of COWORK_SKILL_EXECUTE, and in dev
   it additionally requires the explicit COWORK_SKILL_EXECUTE=1 flag.
   Previously the flag alone controlled exec — one stray `.env` line in
   a production container would have given the model a root shell.

Also decides when a missing COWORK_LANGGRAPH_SECRET is fatal: in
production the service refuses to start (fail closed at import time) so
a rotation/GitHub-secret error can never silently expose threads,
checkpoints and the Gemini key to the internet.
"""

import os
from pathlib import Path

_EXPLICIT_DEV_MARKERS = frozenset({"dev", "development", "local", "test"})
_MARKER_CHARS = set("abcdefghijklmnopqrstuvwxyz0123456789-_ ")


def _marker() -> str:
    """Normalised deployment marker; anything unusual reads as production."""
    raw = (
        os.environ.get("COWORK_LANGGRAPH_ENV", "")
        or os.environ.get("NODE_ENV", "")
    ).strip().lower()
    if not set(raw) <= _MARKER_CHARS or ".." in raw:
        # Garbage or traversal-looking marker: treat as production.
        return "production"
    return raw


def is_production() -> bool:
    """Fail-closed: unknown/empty-in-doubt markers count as production."""
    return _marker() not in _EXPLICIT_DEV_MARKERS


def exec_allowed() -> bool:
    """Host-shell skill exec: explicit dev flag AND non-production marker."""
    return (
        os.environ.get("COWORK_SKILL_EXECUTE", "").strip() == "1"
        and not is_production()
    )


def require_secret_in_production() -> None:
    """Refuse to boot production without a shared secret (fail closed).

    A blank secret in production previously meant open access. Now the
    process dies with an operator-readable line before the server binds.
    """
    if not is_production():
        return
    if not os.environ.get("COWORK_LANGGRAPH_SECRET", "").strip():
        print(
            "COWORK_SECURITY_FATAL production without COWORK_LANGGRAPH_SECRET "
            "- refusing to start (set the secret or COWORK_LANGGRAPH_ENV=development)"
        )
        raise SystemExit(1)


# Root the read-only skill backend may see. deepagents resolves skill
# sources as BACKEND paths (`skills=["/skills/"]`), so the root must stay
# the service folder; containment comes from virtual_mode=True (absolute
# and `..` paths cannot escape the root) plus the read-deny rules in
# graph.py for secrets/checkpoints/auth.
_BASE_DIR = Path(__file__).resolve().parent


def backend_root() -> str:
    """FilesystemBackend root for the read-only skill agent."""
    return str(_BASE_DIR)


# Paths the skill agent must never read, relative to the backend root.
# Matched with wcmatch GLOBSTAR+DOTGLOB, so `/.env*` also covers dotfiles.
READ_DENY_PATHS = [
    "/.env*",
    "/.langgraph_api/**",
    "/auth.py",
    "/security.py",
    "/Dockerfile",
    "/docker-compose*.yml",
]
